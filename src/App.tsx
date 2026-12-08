import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock3,
  Download,
  File,
  FileImage,
  FileText,
  Film,
  GraduationCap,
  LoaderCircle,
  Megaphone,
  MoreHorizontal,
  Paperclip,
  Pin,
  Plus,
  Search,
  Send,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type Material = {
  id: string;
  title: string;
  kind: "PDF" | "PPTX" | "DOCX" | "MP4" | "LINK";
  size: string;
  updated: string;
  fileId?: string;
};

type Module = {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  published: boolean;
  materials: Material[];
};

type Announcement = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  status: "published" | "draft" | "scheduled";
  pinned: boolean;
  readCount: number;
  attachment?: string;
  fileId?: string;
  scheduledFor?: string;
};

type CourseData = {
  modules: Module[];
  announcements: Announcement[];
  readIds: string[];
};

type UploadItem = {
  id: string;
  name: string;
  moduleId: string;
  progress: number;
  error?: string;
  file?: File;
};

const STORAGE_KEY = "scholera-course-state-v1";
const FILE_DB = "scholera-course-files";
const FILE_STORE = "files";
const seedModules: readonly [string, string, string, string][] = [
  ["01", "Foundations of environmental systems", "Systems thinking · Earth as a system", "Jan 13"],
  ["02", "Energy flows & climate", "Radiation balance · Greenhouse effect", "Jan 20"],
  ["03", "Water resources", "Watersheds · Global water security", "Jan 27"],
  ["04", "Soils & food systems", "Soil health · Sustainable agriculture", "Feb 03"],
  ["05", "Biodiversity & conservation", "Ecosystem services · Protected areas", "Feb 10"],
  ["06", "Population & urbanization", "Demographic transitions · Urban form", "Feb 17"],
  ["07", "Air quality & human health", "Atmospheric chemistry · Exposure", "Feb 24"],
  ["08", "Oceans & coastal systems", "Ocean circulation · Coastal resilience", "Mar 03"],
  ["09", "Forests & land use", "Deforestation · Land-use change", "Mar 10"],
  ["10", "Environmental policy", "Institutions · Policy instruments", "Mar 17"],
  ["11", "Waste & circular economies", "Materials flows · Circularity", "Mar 31"],
  ["12", "Environmental justice", "Distribution · Community-led research", "Apr 07"],
  ["13", "Renewable transitions", "Energy futures · Just transitions", "Apr 14"],
  ["14", "Climate adaptation", "Risk, resilience & adaptation planning", "Apr 21"],
  ["15", "Synthesis & final presentations", "Connecting systems · Course review", "Apr 28"],
];

const readingNames = [
  "Lecture notes", "Required reading", "Case study", "Seminar slides",
  "Data exercise", "Discussion guide", "Field notes", "Further reading",
];
const extensions: Material["kind"][] = ["PDF", "PDF", "PPTX", "DOCX", "PDF", "PDF", "MP4", "LINK"];

function createSeedModules(): Module[] {
  return seedModules.map(([number, title, subtitle, date], index) => {
    const subjects = subtitle.split(" · ");
    const materials = readingNames.map((name, itemIndex): Material => ({
      id: `seed-${number}-${itemIndex}`,
      title: `${name}: ${subjects[itemIndex % subjects.length]}`,
      kind: extensions[(itemIndex + index) % extensions.length],
      size: extensions[(itemIndex + index) % extensions.length] === "MP4" ? "18.4 MB" : `${(0.8 + ((index + itemIndex) % 8) * 0.63).toFixed(1)} MB`,
      updated: itemIndex < 3 ? "Added this week" : "Course material",
    }));
    return {
      id: `module-${number}`,
      title,
      subtitle,
      date: `Week ${number} · ${date}`,
      published: index < 14,
      materials,
    };
  });
}

function createSeedAnnouncements(): Announcement[] {
  return [
    {
      id: "announcement-1",
      title: "Week 14 materials and Thursday's guest lecture",
      body: "The climate adaptation readings and Thursday's slides are now available in Module 14. Dr. Maya Chen from the City Resilience Office will join us for the second half of class. Please come with one question about adaptation planning in your community.",
      createdAt: "Today, 9:14 AM",
      status: "published",
      pinned: true,
      readCount: 164,
      attachment: "Guest lecture · Dr. Maya Chen.pdf",
    },
    {
      id: "announcement-2",
      title: "Final presentations: sign-up sheet",
      body: "Presentation groups can now reserve a 12-minute slot for April 30 or May 2. Please coordinate with your group before adding your preferred time.",
      createdAt: "Yesterday, 2:30 PM",
      status: "published",
      pinned: false,
      readCount: 187,
      attachment: "Presentation schedule.xlsx",
    },
    {
      id: "announcement-3",
      title: "Field visit permission forms due Friday",
      body: "A reminder that signed permission forms for our watershed visit are due by Friday at 5 PM. Bring a printed copy to class or leave it in my department mailbox.",
      createdAt: "Monday, 11:06 AM",
      status: "published",
      pinned: false,
      readCount: 193,
    },
    {
      id: "announcement-4",
      title: "Optional review session next week",
      body: "I’ll host an optional review session on Tuesday at 4 PM in Science Hall 204. We’ll revisit energy systems and work through questions for the final.",
      createdAt: "Draft · saved yesterday",
      status: "draft",
      pinned: false,
      readCount: 0,
    },
    {
      id: "announcement-5",
      title: "A note about our last seminar",
      body: "Thank you for the thoughtful conversation on environmental justice. I’ve added the community research toolkit we discussed to Module 12.",
      createdAt: "Apr 9, 8:42 AM",
      status: "published",
      pinned: false,
      readCount: 200,
    },
  ];
}

function loadData(): CourseData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<CourseData>;
      if (Array.isArray(parsed.modules) && Array.isArray(parsed.announcements)) {
        return {
          modules: parsed.modules,
          announcements: parsed.announcements,
          readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [],
        };
      }
    }
  } catch (error) {
    console.error("Could not restore saved course data.", error);
  }
  return { modules: createSeedModules(), announcements: createSeedAnnouncements(), readIds: [] };
}

function openFileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FILE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(FILE_STORE)) {
        request.result.createObjectStore(FILE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Unable to open local file storage."));
  });
}

async function saveFile(id: string, file: File): Promise<void> {
  const db = await openFileDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(FILE_STORE, "readwrite");
    transaction.objectStore(FILE_STORE).put(file, id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Unable to save this file."));
  });
  db.close();
}

async function getFile(id: string): Promise<Blob | undefined> {
  const db = await openFileDb();
  const result = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction(FILE_STORE).objectStore(FILE_STORE).get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error ?? new Error("Unable to retrieve this file."));
  });
  db.close();
  return result;
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function materialKind(fileName: string): Material["kind"] | null {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "PDF";
  if (ext === "ppt" || ext === "pptx" || ext === "key") return "PPTX";
  if (ext === "doc" || ext === "docx" || ext === "txt") return "DOCX";
  if (["mp4", "mov", "webm", "m4v"].includes(ext ?? "")) return "MP4";
  return null;
}

function FileKindIcon({ kind }: { kind: Material["kind"] }) {
  if (kind === "MP4") return <Film size={16} />;
  if (kind === "PPTX") return <FileImage size={16} />;
  if (kind === "LINK") return <ArrowRight size={16} />;
  if (kind === "DOCX") return <FileText size={16} />;
  return <FileText size={16} />;
}

function App() {
  const [data, setData] = useState<CourseData>(loadData);
  const [role, setRole] = useState<"professor" | "student">("professor");
  const [page, setPage] = useState<"modules" | "announcements">("modules");
  const [selectedModuleId, setSelectedModuleId] = useState("module-14");
  const [expandedModuleId, setExpandedModuleId] = useState("module-14");
  const [moduleSearch, setModuleSearch] = useState("");
  const [materialSearch, setMaterialSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("All materials");
  const [announcementFilter, setAnnouncementFilter] = useState("All posts");
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<"module" | "announcement" | null>(null);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [announcementFile, setAnnouncementFile] = useState<File | null>(null);
  const [announcementMenu, setAnnouncementMenu] = useState<string | null>(null);
  const [announcementQuery, setAnnouncementQuery] = useState("");
  const [publishProgress, setPublishProgress] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);
  const moduleSearchRef = useRef<HTMLInputElement>(null);
  const announcementFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("Could not save course data.", error);
      setToast("Changes could not be saved. Check available browser storage.");
    }
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const now = Date.now();
    const due = data.announcements.filter((announcement) => announcement.status === "scheduled" && announcement.scheduledFor && new Date(announcement.scheduledFor).getTime() <= now);
    if (due.length) {
      const dueIds = new Set(due.map((announcement) => announcement.id));
      updateData((current) => ({
        ...current,
        announcements: current.announcements.map((announcement) => dueIds.has(announcement.id)
          ? { ...announcement, status: "published", createdAt: "Just now", readCount: 0, scheduledFor: undefined }
          : announcement),
      }));
    }
  }, [data.announcements]);

  const selectedModule = data.modules.find((module) => module.id === selectedModuleId && (role === "professor" || module.published))
    ?? data.modules.find((module) => role === "professor" || module.published);
  const publishedCount = data.modules.filter((module) => module.published).length;
  const materialCount = data.modules.reduce((total, module) => total + module.materials.length, 0);
  const materialSearchActive = Boolean(materialSearch.trim()) || kindFilter !== "All materials";
  const scheduleMinimum = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const visibleModules = useMemo(() => {
    const query = moduleSearch.trim().toLowerCase();
    return data.modules.filter((module) => (role === "professor" || module.published)
      && `${module.title} ${module.subtitle} ${module.date}`.toLowerCase().includes(query));
  }, [data.modules, moduleSearch, role]);
  const materialSources = materialSearchActive
    ? data.modules.filter((module) => role === "professor" || module.published)
    : selectedModule ? [selectedModule] : [];
  const visibleMaterials = materialSources.flatMap((module) => module.materials
    .filter((material) => {
    const matchesQuery = material.title.toLowerCase().includes(materialSearch.trim().toLowerCase());
    const matchesKind = kindFilter === "All materials" || material.kind === kindFilter;
    return matchesQuery && matchesKind;
    })
    .map((material) => ({ material, module })));
  const visibleAnnouncements = [...data.announcements]
    .filter((announcement) => role === "professor" || announcement.status === "published")
    .filter((announcement) => announcementFilter === "All posts" || announcement.status === announcementFilter.toLowerCase())
    .filter((announcement) => `${announcement.title} ${announcement.body}`.toLowerCase().includes(announcementQuery.trim().toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const unread = data.announcements.filter((announcement) =>
    announcement.status === "published" && !data.readIds.includes(announcement.id),
  ).length;

  function updateData(updater: (current: CourseData) => CourseData) {
    setData((current) => updater(current));
  }

  function updateModule(moduleId: string, updater: (module: Module) => Module) {
    updateData((current) => ({ ...current, modules: current.modules.map((module) => module.id === moduleId ? updater(module) : module) }));
  }

  function moveModule(moduleId: string, direction: -1 | 1) {
    updateData((current) => {
      const index = current.modules.findIndex((module) => module.id === moduleId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.modules.length) return current;
      const modules = [...current.modules];
      [modules[index], modules[target]] = [modules[target], modules[index]];
      return { ...current, modules };
    });
  }

  function beginModuleEdit(module?: Module) {
    setEditingModule(module ?? null);
    setModal("module");
  }

  function saveModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const subtitle = String(form.get("subtitle") ?? "").trim();
    const date = String(form.get("date") ?? "").trim();
    if (!title) return;
    if (editingModule) {
      updateModule(editingModule.id, (module) => ({ ...module, title, subtitle, date }));
      setToast("Module updated");
    } else {
      const module: Module = { id: `module-${crypto.randomUUID()}`, title, subtitle: subtitle || "Course materials", date: date || "New module", published: false, materials: [] };
      updateData((current) => ({ ...current, modules: [...current.modules, module] }));
      setSelectedModuleId(module.id);
      setExpandedModuleId(module.id);
      setToast("Module created as a draft");
    }
    setModal(null);
  }

  function deleteModule(module: Module) {
    if (!window.confirm(`Delete “${module.title}” and its ${module.materials.length} materials? This cannot be undone.`)) return;
    updateData((current) => ({ ...current, modules: current.modules.filter((item) => item.id !== module.id) }));
    const fallback = data.modules.find((item) => item.id !== module.id);
    setSelectedModuleId(fallback?.id ?? "");
    setExpandedModuleId(fallback?.id ?? "");
    setToast("Module deleted");
  }

  async function processFiles(files: FileList | File[], moduleId: string, retryingId?: string) {
    const list = Array.from(files);
    for (const file of list) {
      const id = retryingId ?? `upload-${crypto.randomUUID()}`;
      const kind = materialKind(file.name);
      const error = !kind
        ? "File type not supported. Choose a PDF, presentation, document or video."
        : file.size > 150 * 1024 * 1024
          ? "File exceeds the 150 MB limit."
          : undefined;
      setUploads((current) => [...current.filter((item) => item.id !== id), { id, name: file.name, moduleId, progress: error ? 0 : 7, error, file }]);
      if (error) continue;

      const timer = window.setInterval(() => {
        setUploads((current) => current.map((item) => item.id === id ? { ...item, progress: Math.min(item.progress + 23, 92) } : item));
      }, 180);
      try {
        await new Promise((resolve) => window.setTimeout(resolve, 820));
        await saveFile(id, file);
        window.clearInterval(timer);
        const material: Material = {
          id: `material-${crypto.randomUUID()}`,
          title: file.name,
          kind: kind!,
          size: formatSize(file.size),
          updated: "Just uploaded",
          fileId: id,
        };
        updateModule(moduleId, (module) => ({ ...module, materials: [...module.materials, material] }));
        setUploads((current) => current.map((item) => item.id === id ? { ...item, progress: 100 } : item));
        setToast(`${file.name} added to ${data.modules.find((module) => module.id === moduleId)?.title ?? "module"}`);
        window.setTimeout(() => setUploads((current) => current.filter((item) => item.id !== id)), 2300);
      } catch (error) {
        window.clearInterval(timer);
        console.error("File upload failed.", error);
        setUploads((current) => current.map((item) => item.id === id ? { ...item, error: "Could not save this file in browser storage.", progress: 0 } : item));
      }
    }
  }

  function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (files && selectedModule) void processFiles(files, selectedModule.id);
    event.target.value = "";
  }

  async function downloadMaterial(material: Material) {
    if (material.fileId) {
      try {
        const blob = await getFile(material.fileId);
        if (!blob) {
          setToast("This file is no longer available in local storage");
          return;
        }
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = material.title;
        anchor.click();
        URL.revokeObjectURL(url);
      } catch (error) {
        console.error("Could not open this material.", error);
        setToast("Could not open this material");
      }
    } else {
      setToast("Sample course entry only · upload a file to make it downloadable");
    }
  }

  function deleteMaterial(material: Material, moduleId = selectedModule?.id) {
    const module = data.modules.find((item) => item.id === moduleId);
    if (!module || !window.confirm(`Remove “${material.title}” from ${module.title}?`)) return;
    updateModule(module.id, (item) => ({ ...item, materials: item.materials.filter((entry) => entry.id !== material.id) }));
    setToast("Material removed");
  }

  function toggleModulePublished(module: Module) {
    updateModule(module.id, (item) => ({ ...item, published: !item.published }));
    setToast(module.published ? "Module moved to drafts" : "Module published for students");
  }

  function openAnnouncementEditor(announcement?: Announcement) {
    setEditingAnnouncement(announcement ?? null);
    setAnnouncementFile(null);
    setModal("announcement");
    setAnnouncementMenu(null);
  }

  async function saveAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const shouldPublish = submitter instanceof HTMLButtonElement && submitter.name === "publish";
    const title = String(form.get("title") ?? "").trim();
    const body = String(form.get("body") ?? "").trim();
    const scheduledFor = String(form.get("scheduledFor") ?? "");
    const attachment = String(form.get("attachment") ?? "").trim();
    if (!title || !body) return;
    const status: Announcement["status"] = shouldPublish
      ? scheduledFor ? "scheduled" : "published"
      : editingAnnouncement?.status === "published" ? "published" : "draft";
    const fileId = announcementFile
      ? editingAnnouncement?.fileId ?? `announcement-file-${crypto.randomUUID()}`
      : editingAnnouncement?.fileId;
    if (announcementFile && fileId) {
      try {
        await saveFile(fileId, announcementFile);
      } catch (error) {
        console.error("Could not save announcement attachment.", error);
        setToast("Could not save the attachment in browser storage");
        return;
      }
    }
    const announcement: Announcement = {
      id: editingAnnouncement?.id ?? `announcement-${crypto.randomUUID()}`,
      title,
      body,
      createdAt: status === "scheduled"
        ? `Scheduled · ${new Date(scheduledFor).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`
        : status === "published" ? editingAnnouncement?.createdAt ?? "Just now"
          : editingAnnouncement?.status === "draft" ? editingAnnouncement.createdAt : "Draft · saved just now",
      status: status === "published" && (!editingAnnouncement || editingAnnouncement.status !== "published") ? "draft" : status,
      pinned: editingAnnouncement?.pinned ?? false,
      readCount: editingAnnouncement?.readCount ?? 0,
      attachment: announcementFile?.name ?? (attachment || undefined),
      fileId,
      scheduledFor: status === "scheduled" ? scheduledFor : undefined,
    };
    updateData((current) => ({
      ...current,
      announcements: editingAnnouncement
        ? current.announcements.map((item) => item.id === announcement.id ? announcement : item)
        : [announcement, ...current.announcements],
    }));
    setModal(null);
    if (status === "published" && (!editingAnnouncement || editingAnnouncement.status !== "published")) {
      window.setTimeout(() => publishAnnouncement(announcement), 0);
    } else {
      setToast(editingAnnouncement ? "Announcement updated" : status === "scheduled" ? "Announcement scheduled" : "Draft saved");
    }
  }

  function publishAnnouncement(announcement: Announcement) {
    setAnnouncementMenu(null);
    setPublishProgress(0);
    let progress = 0;
    const timer = window.setInterval(() => {
      progress = Math.min(progress + 20, 100);
      setPublishProgress(progress);
      if (progress === 100) {
        window.clearInterval(timer);
        updateData((current) => ({
          ...current,
          announcements: current.announcements.map((item) => item.id === announcement.id
            ? { ...item, status: "published", createdAt: "Just now", readCount: 0, scheduledFor: undefined }
            : item),
        }));
        setToast("Sent to 200 students · delivery complete");
        window.setTimeout(() => setPublishProgress(null), 1200);
      }
    }, 140);
  }

  function togglePin(id: string) {
    updateData((current) => ({ ...current, announcements: current.announcements.map((item) => item.id === id ? { ...item, pinned: !item.pinned } : item) }));
    setAnnouncementMenu(null);
  }

  function deleteAnnouncement(announcement: Announcement) {
    if (!window.confirm(`Delete “${announcement.title}”?`)) return;
    updateData((current) => ({ ...current, announcements: current.announcements.filter((item) => item.id !== announcement.id) }));
    setAnnouncementMenu(null);
    setToast("Announcement deleted");
  }

  function markRead(announcement: Announcement) {
    if (role !== "student" || announcement.status !== "published" || data.readIds.includes(announcement.id)) return;
    updateData((current) => ({
      ...current,
      readIds: [...current.readIds, announcement.id],
      announcements: current.announcements.map((item) => item.id === announcement.id
        ? { ...item, readCount: Math.min(200, item.readCount + 1) }
        : item),
    }));
  }

  async function downloadAnnouncementAttachment(announcement: Announcement) {
    if (announcement.fileId) {
      try {
        const blob = await getFile(announcement.fileId);
        if (blob) {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = announcement.attachment ?? "course-attachment";
          anchor.click();
          URL.revokeObjectURL(url);
          return;
        }
      } catch (error) {
        console.error("Could not open announcement attachment.", error);
        setToast("Could not open this attachment");
        return;
      }
    }
    setToast(`Attachment: ${announcement.attachment}`);
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><BookOpen size={19} strokeWidth={2.2} /></div><span>Scholera</span></div>
        <div className="course-selector">
          <div className="course-initial">ES</div>
          <div className="course-meta"><span className="eyebrow">MY COURSE</span><strong>Environmental<br />Systems</strong><small>ENVS 204 · Spring 2025</small></div>
          <ChevronDown size={15} className="course-chevron" />
        </div>
        <div className="sidebar-label">COURSE SPACE</div>
        <nav className="main-nav" aria-label="Course pages">
          <button className={`nav-item ${page === "modules" ? "active" : ""}`} onClick={() => { setPage("modules"); setMobileMenuOpen(false); }}>
            <BookOpen size={18} /><span>Modules</span><span className="nav-count">{publishedCount}</span>
          </button>
          <button className={`nav-item ${page === "announcements" ? "active" : ""}`} onClick={() => { setPage("announcements"); setMobileMenuOpen(false); }}>
            <Megaphone size={18} /><span>Announcements</span>            {role === "student" && unread > 0 && <span className="unread-dot" />}
          </button>
        </nav>
        <div className="sidebar-course-note">
          <div className="note-icon"><GraduationCap size={16} /></div>
          <div><strong>Week 14 of 15</strong><span>Semester is almost done</span></div>
        </div>
        <div className="sidebar-bottom">
          <div className="instructor-avatar">{role === "professor" ? "MC" : "JR"}</div>
          <div className="instructor-info"><strong>{role === "professor" ? "Maya Chen" : "Jordan Rivera"}</strong><span>{role === "professor" ? "Course professor" : "Student · enrolled"}</span></div>
          <button className="icon-button subtle" aria-label="Course settings" onClick={() => setToast("Course settings are managed by your institution")}><Settings2 size={17} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu-button icon-button" aria-label="Open course navigation" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}><BookOpen size={19} /></button>
          <div className="breadcrumbs"><span>My courses</span><ChevronRight size={14} /><strong>Environmental Systems</strong></div>
          <div className="topbar-actions">
            <div className="role-switch" aria-label="Switch experience">
              <button className={role === "professor" ? "selected" : ""} onClick={() => { setRole("professor"); setAnnouncementFilter("All posts"); }}><GraduationCap size={15} /><span>Professor</span></button>
              <button className={role === "student" ? "selected" : ""} onClick={() => { setRole("student"); setAnnouncementFilter("All posts"); }}><BookOpen size={15} /><span>Student</span></button>
            </div>
            <button className="notification-button icon-button" aria-label="Notifications" onClick={() => { setPage("announcements"); setToast(`${unread} announcements have unread activity`); }}><Bell size={18} />{unread > 0 && <span className="notification-dot" />}</button>
            <div className="avatar">{role === "professor" ? "MC" : "JR"}</div>
          </div>
        </header>

        <div className="page-content">
          {page === "modules" ? (
            <section aria-labelledby="modules-title">
              <div className="page-heading">
                <div>
                  <div className="overline"><span>ENVS 204</span><span className="overline-separator">/</span><span>COURSE CONTENT</span></div>
                  <h1 id="modules-title">Modules</h1>
                  <p className="page-description">A week-by-week home for everything we’re learning together.</p>
                </div>
                {role === "professor" && <button className="primary-button" onClick={() => beginModuleEdit()}><Plus size={17} />Create module</button>}
              </div>
              <div className="course-summary">
                <div className="summary-icon"><ClipboardList size={18} /></div>
                <div className="summary-copy"><strong>Spring semester at a glance</strong><span>{data.modules.length} modules <i /> {materialCount} materials <i /> {publishedCount} published</span></div>
                <span className="semester-status"><span className="status-dot" /> Week 14 in progress</span>
              </div>
              <div className="module-workspace">
                <div className="module-list-panel">
                  <div className="panel-title-row"><div><h2>Course modules</h2><span>{role === "student" ? publishedCount : data.modules.length} total</span></div><button className="icon-button filter-button" aria-label="Focus module search" onClick={() => moduleSearchRef.current?.focus()}><Search size={16} /></button></div>
                  <label className="search-field module-search"><Search size={16} /><input ref={moduleSearchRef} value={moduleSearch} onChange={(event) => setModuleSearch(event.target.value)} placeholder="Find a module" aria-label="Find a module" />{moduleSearch && <button type="button" className="clear-search" onClick={() => setModuleSearch("")} aria-label="Clear module search"><X size={14} /></button>}</label>
                  <div className="module-list">
                    {visibleModules.map((module) => (
                      <article key={module.id} className={`module-item ${selectedModule?.id === module.id ? "selected" : ""}`}>
                        <button className="module-main" onClick={() => { setSelectedModuleId(module.id); setExpandedModuleId(expandedModuleId === module.id ? "" : module.id); }}>
                          <span className="module-number">{module.id.startsWith("module-") && module.id.length < 12 ? module.id.split("-")[1] : "＋"}</span>
                          <span className="module-name"><strong>{module.title}</strong><small>{module.materials.length} materials · {module.date.split(" · ")[0]}</small></span>
                          {module.published ? <span className="published-mark" title="Published"><Check size={14} /></span> : <span className="draft-mark">Draft</span>}
                          <ChevronRight className={`module-chevron ${expandedModuleId === module.id ? "rotated" : ""}`} size={16} />
                        </button>
                        {role === "professor" && selectedModule?.id === module.id && <div className="module-inline-actions">
                          <button aria-label={`Move ${module.title} up`} title="Move up" onClick={() => moveModule(module.id, -1)}><ArrowUp size={13} /></button>
                          <button aria-label={`Move ${module.title} down`} title="Move down" onClick={() => moveModule(module.id, 1)}><ArrowDown size={13} /></button>
                          <button onClick={() => beginModuleEdit(module)}>Edit details</button>
                          <button aria-label={`Delete ${module.title}`} title="Delete module" onClick={() => deleteModule(module)}><Trash2 size={13} /></button>
                        </div>}
                      </article>
                    ))}
                    {visibleModules.length === 0 && <div className="empty-mini"><Search size={17} /><strong>No matching modules</strong><span>Try a different title or topic.</span></div>}
                  </div>
                  <div className="module-list-footer"><span><span className="published-mark tiny"><Check size={11} /></span> Available to students</span><span className="draft-mark tiny-draft">Draft</span></div>
                </div>

                <div className="materials-panel">
                  {selectedModule ? <>
                    <div className="module-detail-heading">
                      <div className="detail-eyebrow">{selectedModule.date.toUpperCase()}</div>
                      <div className="detail-title-row"><div><h2>{selectedModule.title}</h2><p>{selectedModule.subtitle}</p></div>
                        {role === "professor" && <button className={selectedModule.published ? "outline-button" : "primary-button"} onClick={() => toggleModulePublished(selectedModule)}>{selectedModule.published ? <><Check size={15} />Published</> : <><Send size={15} />Publish module</>}</button>}
                        {role === "student" && <span className="available-label"><Check size={14} /> Available</span>}
                      </div>
                    </div>
                    <div className="materials-toolbar">
                      <div className="materials-count"><strong>Materials</strong><span>{materialSearchActive ? `${visibleMaterials.length} matches in course` : `${visibleMaterials.length} of ${selectedModule.materials.length}`}</span></div>
                      <div className="materials-tools">
                        <label className="search-field materials-search"><Search size={15} /><input value={materialSearch} onChange={(event) => setMaterialSearch(event.target.value)} placeholder="Search course materials" aria-label="Search course materials" />{materialSearch && <button type="button" className="clear-search" onClick={() => setMaterialSearch("")} aria-label="Clear material search"><X size={13} /></button>}</label>
                        <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)} aria-label="Filter materials by type"><option>All materials</option><option>PDF</option><option>PPTX</option><option>DOCX</option><option>MP4</option><option>LINK</option></select>
                        {role === "professor" && <><button className="upload-button" onClick={() => uploadRef.current?.click()}><Upload size={15} /><span>Add files</span></button><input ref={uploadRef} className="hidden-input" type="file" multiple onChange={handleUpload} /></>}
                      </div>
                    </div>
                    {role === "professor" && uploads.filter((item) => item.moduleId === selectedModule.id).map((upload) => (
                      <div key={upload.id} className={`upload-status ${upload.error ? "upload-error" : ""}`}>
                        <div className="upload-file-icon">{upload.error ? <CircleAlert size={16} /> : <LoaderCircle size={16} className={upload.progress < 100 ? "spin" : ""} />}</div>
                        <div className="upload-copy"><strong>{upload.name}</strong><span>{upload.error || (upload.progress === 100 ? "Added to module" : `Uploading · ${upload.progress}%`)}</span>{!upload.error && <div className="progress-track"><span style={{ width: `${upload.progress}%` }} /></div>}</div>
                        {upload.error && <button className="retry-button" onClick={() => {
                          if (upload.error?.startsWith("Could not save this file") && upload.file) {
                            void processFiles([upload.file], upload.moduleId, upload.id);
                          } else {
                            setUploads((current) => current.filter((item) => item.id !== upload.id));
                            uploadRef.current?.click();
                          }
                        }}>Retry</button>}
                        {upload.progress === 100 && <Check size={16} className="upload-success" />}
                        {upload.error && <button className="icon-button subtle" aria-label="Dismiss upload error" onClick={() => setUploads((current) => current.filter((item) => item.id !== upload.id))}><X size={15} /></button>}
                      </div>
                    ))}
                    <div className="material-list">
                      {visibleMaterials.map(({ material, module }) => (
                        <article className="material-row" key={material.id}>
                          <div className={`file-type-icon file-${material.kind.toLowerCase()}`}><FileKindIcon kind={material.kind} /></div>
                          <div className="material-info"><strong>{material.title}</strong><span>{material.kind} <i /> {material.size} <i /> {material.updated}</span>{materialSearchActive && <small className="material-origin">{module.title}</small>}</div>
                          {role === "student" ? <button className="download-button" onClick={() => void downloadMaterial(material)} aria-label={`Download ${material.title}`}><Download size={16} /><span>Download</span></button>
                            : <div className="material-actions"><button title="Download file" aria-label={`Download ${material.title}`} onClick={() => void downloadMaterial(material)}><Download size={15} /></button><button title="Remove from module" aria-label={`Remove ${material.title}`} onClick={() => deleteMaterial(material, module.id)}><Trash2 size={15} /></button></div>}
                          {material.updated === "Added this week" && <span className="new-tag">NEW</span>}
                        </article>
                      ))}
                      {visibleMaterials.length === 0 && <div className="empty-materials"><div className="empty-icon"><File size={20} /></div><strong>{selectedModule.materials.length ? "No materials match your search" : "Nothing here just yet"}</strong><span>{selectedModule.materials.length ? "Try another search or file type." : role === "professor" ? "Add a reading, slide deck or video to get started." : "Your professor hasn’t added materials to this module."}</span>{role === "professor" && !selectedModule.materials.length && <button className="text-button" onClick={() => uploadRef.current?.click()}><Plus size={15} />Add your first file</button>}</div>}
                    </div>
                    {selectedModule.materials.length > 0 && <div className="materials-footer"><CheckCheck size={15} /><span>Everything for this week, in one place.</span></div>}
                  </> : <div className="empty-materials large-empty"><div className="empty-icon"><BookOpen size={21} /></div><strong>Your course is ready for its first module</strong><span>Start with a module, then add readings, slides and other resources.</span>{role === "professor" && <button className="primary-button" onClick={() => beginModuleEdit()}><Plus size={16} />Create a module</button>}</div>}
                </div>
              </div>
              {role === "student" && <div className="student-tip"><Clock3 size={15} /><span>Looking for something specific? Search across this week’s materials above.</span></div>}
            </section>
          ) : (
            <section aria-labelledby="announcements-title" className="announcements-page">
              <div className="page-heading announcement-heading">
                <div><div className="overline"><span>ENVS 204</span><span className="overline-separator">/</span><span>STAY IN THE LOOP</span></div><h1 id="announcements-title">Announcements</h1><p className="page-description">The latest notes and updates from your course.</p></div>
                {role === "professor" && <button className="primary-button" onClick={() => openAnnouncementEditor()}><Plus size={17} />Write announcement</button>}
              </div>
              <div className="announcement-overview">
                <div className="overview-icon"><Megaphone size={18} /></div>
                <div className="overview-main"><strong>{role === "professor" ? "Reach everyone in your class" : unread ? "New announcements to catch up on" : "You’re all caught up"}</strong><span>{role === "professor" ? "A clear update here reaches all 200 enrolled students." : unread ? `${unread} posts are still unread in this course.` : "You’ve read all the latest notes from Maya Chen."}</span></div>
                {role === "professor" ? <div className="audience-chip"><GraduationCap size={15} />200 students</div> : <div className="audience-chip student-updated"><Check size={15} />{unread ? `${unread} new` : "All caught up"}</div>}
              </div>
              {publishProgress !== null && <div className="publish-progress-card">
                <div className="publish-progress-icon">{publishProgress === 100 ? <Check size={17} /> : <LoaderCircle size={17} className="spin" />}</div>
                <div className="publish-progress-copy"><strong>{publishProgress === 100 ? "Announcement sent" : "Sending announcement to your class…"}</strong><span>{publishProgress === 100 ? "Delivered to 200 students" : `${Math.round(publishProgress * 2)} of 200 students notified`}</span><div className="progress-track"><span style={{ width: `${publishProgress}%` }} /></div></div>
                <span className="publish-percent">{publishProgress === 100 ? "Done" : `${Math.round(publishProgress * 2)}%`}</span>
              </div>}
              <div className="announcement-controls">
                {role === "professor" && <div className="announcement-tabs" role="tablist" aria-label="Filter announcements">
                  {["All posts", "Published", "Draft", "Scheduled"].map((filter) => <button key={filter} role="tab" aria-selected={announcementFilter === filter} className={announcementFilter === filter ? "active" : ""} onClick={() => setAnnouncementFilter(filter)}>{filter}{filter === "Draft" && role === "professor" && <span>{data.announcements.filter((item) => item.status === "draft").length}</span>}</button>)}
                </div>}
                <label className="search-field announcement-search"><Search size={16} /><input value={announcementQuery} onChange={(event) => setAnnouncementQuery(event.target.value)} placeholder="Search announcements" aria-label="Search announcements" />{announcementQuery && <button className="clear-search" onClick={() => setAnnouncementQuery("")} aria-label="Clear announcement search"><X size={14} /></button>}</label>
              </div>
              <div className="announcement-list">
                {visibleAnnouncements.map((announcement) => (
                  <article key={announcement.id} className={`announcement-card ${announcement.pinned ? "is-pinned" : ""}`}>
                    {announcement.pinned && <div className="pinned-label"><Pin size={13} fill="currentColor" />PINNED FOR THE CLASS</div>}
                    <div className="announcement-card-main">
                      <div className="announcement-avatar">MC</div>
                      <div className="announcement-content">
                        <div className="announcement-author-line"><strong>Maya Chen</strong><span className="author-role">{role === "professor" ? "Professor" : "Course professor"}</span><span className="announcement-time">{announcement.createdAt}</span></div>
                        <h2>{announcement.title}</h2>
                        <p>{announcement.body}</p>
                        {announcement.attachment && <button className="attachment-chip" onClick={() => void downloadAnnouncementAttachment(announcement)}><Paperclip size={14} /><span>{announcement.attachment}</span><Download size={13} /></button>}
                        {announcement.status === "scheduled" && <div className="scheduled-note"><Clock3 size={14} />Scheduled to publish {announcement.createdAt.replace("Scheduled · ", "")}</div>}
                        {announcement.status === "published" && <div className="announcement-meta-row">
                          {role === "professor" ? <span className="read-status"><CheckCheck size={15} />Read by {announcement.readCount} of 200 students</span> : <span className="read-status"><Check size={15} />Posted to your class</span>}
                          {role === "professor" && <div className="read-track"><span style={{ width: `${announcement.readCount / 2}%` }} /></div>}
                        </div>}
                        {announcement.status === "draft" && <div className="draft-status"><span className="status-dot gray" />Draft · Only you can see this</div>}
                      </div>
                      {role === "professor" && <div className="announcement-menu-wrap">
                        <button className="icon-button announcement-menu-trigger" aria-label="Announcement actions" onClick={() => setAnnouncementMenu(announcementMenu === announcement.id ? null : announcement.id)}><MoreHorizontal size={19} /></button>
                        {announcementMenu === announcement.id && <div className="dropdown-menu">
                          <button onClick={() => openAnnouncementEditor(announcement)}><FileText size={15} />Edit announcement</button>
                          {announcement.status !== "published" && <button onClick={() => publishAnnouncement(announcement)}><Send size={15} />{announcement.status === "scheduled" ? "Publish now" : "Publish to class"}</button>}
                          <button onClick={() => togglePin(announcement.id)}><Pin size={15} />{announcement.pinned ? "Unpin announcement" : "Pin for the class"}</button>
                          <button className="danger-menu-item" onClick={() => deleteAnnouncement(announcement)}><Trash2 size={15} />Delete announcement</button>
                        </div>}
                      </div>}
                    </div>
                    {role === "student" && announcement.status === "published" && !data.readIds.includes(announcement.id) && <button className="mark-read-button" onClick={() => markRead(announcement)}>Mark as read</button>}
                  </article>
                ))}
                {visibleAnnouncements.length === 0 && <div className="empty-announcements"><div className="empty-icon"><Megaphone size={21} /></div><strong>{announcementQuery ? "No announcements found" : `No ${announcementFilter.toLowerCase()} announcements`}</strong><span>{announcementQuery ? "Try another search term." : role === "professor" ? "Announcements you create for your students will appear here." : "Check back later for updates from your professor."}</span>{role === "professor" && !announcementQuery && <button className="primary-button" onClick={() => openAnnouncementEditor()}><Plus size={16} />Write announcement</button>}</div>}
              </div>
              <div className="announcement-footer"><span>Showing {visibleAnnouncements.length} of {data.announcements.length} announcements</span><span>ENVS 204 · Spring 2025</span></div>
            </section>
          )}
        </div>
      </main>

      {modal === "module" && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <form className="dialog module-dialog" onSubmit={saveModule} aria-label={editingModule ? "Edit module" : "Create module"}>
          <div className="dialog-header"><div><span className="dialog-kicker">COURSE CONTENT</span><h2>{editingModule ? "Edit module" : "Create a module"}</h2></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={18} /></button></div>
          <p className="dialog-description">{editingModule ? "Keep your course outline clear and easy to follow." : "Give this part of your course a clear name and focus."}</p>
          <label className="form-label">Module name<input name="title" defaultValue={editingModule?.title ?? ""} placeholder="e.g. Climate adaptation" required autoFocus /></label>
          <label className="form-label">Topics or short description<input name="subtitle" defaultValue={editingModule?.subtitle ?? ""} placeholder="e.g. Risk, resilience & planning" /></label>
          <label className="form-label">Week / date<input name="date" defaultValue={editingModule?.date ?? `Week ${data.modules.length + 1}`} placeholder="e.g. Week 15 · May 5" /></label>
          <div className="dialog-actions"><button type="button" className="outline-button" onClick={() => setModal(null)}>Cancel</button><button className="primary-button" type="submit">{editingModule ? "Save changes" : "Create module"}</button></div>
        </form>
      </div>}

      {modal === "announcement" && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <form className="dialog announcement-dialog" onSubmit={saveAnnouncement} aria-label={editingAnnouncement ? "Edit announcement" : "Write announcement"}>
          <div className="dialog-header"><div><span className="dialog-kicker">ENVS 204 · 200 STUDENTS</span><h2>{editingAnnouncement ? "Edit announcement" : "Write an announcement"}</h2></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={18} /></button></div>
          <p className="dialog-description">Your students will see this in Announcements and receive a course notification.</p>
          <label className="form-label">Subject<input name="title" defaultValue={editingAnnouncement?.title ?? ""} placeholder="What should students know?" required autoFocus /></label>
          <label className="form-label">Message<textarea name="body" defaultValue={editingAnnouncement?.body ?? ""} rows={5} placeholder="Write a clear, helpful note for your class…" required /></label>
          <label className="form-label">Attachment <span className="optional-label">Optional</span><div className="attachment-input"><Paperclip size={16} /><input name="attachment" defaultValue={editingAnnouncement?.attachment ?? ""} placeholder="Add a file name or link" /><button type="button" onClick={() => announcementFileRef.current?.click()}>{announcementFile ? announcementFile.name : "Browse"}</button><input ref={announcementFileRef} className="hidden-input" type="file" onChange={(event) => setAnnouncementFile(event.target.files?.[0] ?? null)} /></div></label>
          <label className="form-label">Schedule for <span className="optional-label">Optional</span><input name="scheduledFor" type="datetime-local" defaultValue={editingAnnouncement?.scheduledFor ?? ""} min={scheduleMinimum} /></label>
          <div className="draft-explainer"><Clock3 size={15} /><span>Save as a draft to review later, or schedule a time for it to reach the class.</span></div>
          <div className="dialog-actions"><button type="button" className="outline-button" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="outline-button"><FileText size={15} />Save draft</button><button type="submit" name="publish" value="true" className="primary-button"><Send size={15} />{editingAnnouncement?.status === "published" ? "Save changes" : "Publish / schedule"}</button></div>
        </form>
      </div>}

      {mobileMenuOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} />}
      {toast && <div className="toast" role="status"><Check size={16} /><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast("")}><X size={14} /></button></div>}
    </div>
  );
}

export default App;
