import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  PlayCircle,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  ApiError,
  apiRequest,
  uploadClassVideoFile,
  uploadSlideFile,
  uploadSlideImageFile,
} from '../lib/api';

export interface SlideImageItem {
  url: string;
  caption: string;
}

export interface ModuleTopicItem {
  id: string;
  moduleId: string;
  orderIndex: number;
  title: string;
  content: string;
  slideResourceUrl: string | null;
  slideImagesJson?: SlideImageItem[] | null;
  slideImages?: SlideImageItem[];
  videoUrl: string | null;
  videoExpiresAt?: string | null;
  isPublished: boolean;
  isLocked?: boolean;
  isCompleted?: boolean;
  totalSections?: number;
  completedSections?: number;
}

interface TopicStudioModalProps {
  role: 'admin' | 'tutor';
  cohortCode: string;
  moduleId: string;
  weekNumber: number;
  moduleTitle: string;
  existingTopic?: ModuleTopicItem | null;
  nextOrderIndex: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function normalizeImages(topic?: ModuleTopicItem | null): SlideImageItem[] {
  const raw = topic?.slideImages ?? topic?.slideImagesJson;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is SlideImageItem => Boolean(item && typeof item.url === 'string'))
    .map((item) => ({ url: item.url, caption: item.caption || '' }));
}

export const TopicStudioModal: React.FC<TopicStudioModalProps> = ({
  role,
  cohortCode,
  moduleId,
  weekNumber,
  moduleTitle,
  existingTopic,
  nextOrderIndex,
  onClose,
  onSaved,
}) => {
  const apiPrefix = role === 'admin' ? '/admin' : '/tutor';

  const [orderIndex, setOrderIndex] = useState<number>(
    existingTopic?.orderIndex ?? nextOrderIndex
  );
  const [title, setTitle] = useState<string>(existingTopic?.title ?? '');
  const [content, setContent] = useState<string>(existingTopic?.content ?? '');
  const [slideResourceUrl, setSlideResourceUrl] = useState<string>(
    existingTopic?.slideResourceUrl ?? ''
  );
  const [slideImages, setSlideImages] = useState<SlideImageItem[]>(() =>
    normalizeImages(existingTopic)
  );
  const [videoUrl, setVideoUrl] = useState<string>(existingTopic?.videoUrl ?? '');
  const [totalSections, setTotalSections] = useState<number>(
    Math.max(1, existingTopic?.totalSections ?? 1)
  );
  const [completedSections, setCompletedSections] = useState<number>(
    Math.max(0, Math.min(existingTopic?.totalSections ?? 1, existingTopic?.completedSections ?? 0))
  );
  const [isPublished, setIsPublished] = useState<boolean>(existingTopic?.isPublished ?? true);

  const [previewTab, setPreviewTab] = useState<'notes' | 'pdf' | 'video'>(() =>
    existingTopic?.slideResourceUrl ? 'pdf' : 'notes'
  );
  const [fullPreview, setFullPreview] = useState<boolean>(false);

  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploadNotice, setUploadNotice] = useState('');

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadPdf = async (file: File) => {
    setUploadingPdf(true);
    setError('');
    setUploadNotice('');
    try {
      const res = await uploadSlideFile(
        role === 'admin' ? '/admin/uploads/slide' : '/tutor/uploads/slide',
        file,
        {
          title: title.trim() || `Week ${weekNumber} — Topic ${orderIndex}`,
          subtitle: `${cohortCode} · Week ${weekNumber}: ${moduleTitle}`,
        }
      );
      setSlideResourceUrl(res.url);
      setPreviewTab('pdf');
      setUploadNotice(
        res.branded
          ? `PDF uploaded with ExtremeSolutions watermark: ${res.originalName}`
          : `Slide uploaded: ${res.originalName}`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'PDF upload failed.');
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleUploadImage = async (file: File) => {
    setUploadingImage(true);
    setError('');
    setUploadNotice('');
    try {
      const res = await uploadSlideImageFile(
        role === 'admin' ? '/admin/uploads/image' : '/tutor/uploads/image',
        file
      );
      setSlideImages((prev) => [...prev, { url: res.url, caption: '' }]);
      setPreviewTab('notes');
      setUploadNotice(`Slide image attached: ${res.originalName}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleUploadVideo = async (file: File) => {
    setUploadingVideo(true);
    setError('');
    setUploadNotice('');
    try {
      const res = await uploadClassVideoFile(
        role === 'admin' ? '/admin/uploads/video' : '/tutor/uploads/video',
        file
      );
      setVideoUrl(res.url);
      setPreviewTab('video');
      setUploadNotice(
        `Video uploaded (${res.originalName}). Auto-expires after ${res.retentionHours} hours.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Video upload failed.');
    } finally {
      setUploadingVideo(false);
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a topic title.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        orderIndex,
        title: title.trim(),
        content,
        slideResourceUrl: slideResourceUrl.trim(),
        slideImages,
        videoUrl: videoUrl.trim(),
        totalSections: Math.max(1, totalSections),
        completedSections: Math.max(0, Math.min(Math.max(1, totalSections), completedSections)),
        isPublished,
      };

      if (existingTopic) {
        await apiRequest(`${apiPrefix}/topics/${existingTopic.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        onSaved(`Topic "${title.trim()}" updated for Week ${weekNumber}.`);
      } else {
        await apiRequest(`${apiPrefix}/modules/${moduleId}/topics`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onSaved(`Topic "${title.trim()}" added to Week ${weekNumber}.`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save topic.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0a192f]/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-[1440px] max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Modal Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#f8fafc] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#00994d]">
              {cohortCode} · Week {weekNumber}: {moduleTitle}
            </div>
            <h2 className="text-base font-bold text-[#0a192f]">
              {existingTopic ? `Edit Topic ${orderIndex}` : `Add Topic to Week ${weekNumber}`}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFullPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                fullPreview
                  ? 'border-[#0a192f] bg-[#0a192f] text-white'
                  : 'border-slate-300 bg-white text-[#0a192f] hover:border-[#0a192f]'
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-[#00994d]" />
              {fullPreview ? 'Back to Split Editor' : 'Full Student Preview'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0a192f] cursor-pointer"
              aria-label="Close topic studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Alerts */}
        {(error || uploadNotice) && (
          <div className="px-5 pt-3">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
            {uploadNotice && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                {uploadNotice}
              </div>
            )}
          </div>
        )}

        {/* Main Split Workspace: Left Editor | Right Live Student Preview */}
        <div
          className={`flex-1 overflow-y-auto grid ${
            fullPreview ? 'grid-cols-1' : 'lg:grid-cols-2'
          } divide-y lg:divide-y-0 lg:divide-x divide-slate-200`}
        >
          {/* LEFT: CLEAN TOPIC EDITOR */}
          {!fullPreview && (
            <form onSubmit={handleSave} className="p-5 space-y-5">
              {/* Step 1: Topic Details */}
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  1. Topic Information
                </div>
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Topic #
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={orderIndex}
                      onChange={(e) => setOrderIndex(Number(e.target.value) || 1)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Topic Title
                    </label>
                    <input
                      required
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. REST API Design & Status Codes"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Total Sections in This Topic
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={totalSections}
                      onChange={(e) => {
                        const nextTotal = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                        setTotalSections(nextTotal);
                        if (completedSections > nextTotal) setCompletedSections(nextTotal);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0a192f]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Sections Covered ({Math.round((Math.min(completedSections, totalSections) / Math.max(1, totalSections)) * 100)}%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={totalSections}
                      value={completedSections}
                      onChange={(e) =>
                        setCompletedSections(
                          Math.max(0, Math.min(totalSections, Number(e.target.value) || 0))
                        )
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0a192f]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Topic Explanation &amp; Key Takeaways
                  </label>
                  <textarea
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write the explanation, key points, or reading guide for this specific topic..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed"
                  />
                </div>
              </div>

              {/* Step 2: Topic Explanation PDF Slide */}
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#0a192f] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#00994d]" />
                      2. Topic PDF Slides (Auto-Branded)
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Upload the PDF/PPTX specifically explaining this topic. Branded automatically.
                    </p>
                  </div>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept=".pdf,.ppt,.pptx,application/pdf"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadPdf(f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingPdf}
                    onClick={() => pdfInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#00994d] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#00ff88]" />
                    {uploadingPdf ? 'Uploading...' : slideResourceUrl ? 'Replace PDF' : 'Upload PDF'}
                  </button>
                </div>
                {slideResourceUrl && (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-emerald-200 px-3 py-2 text-[11px]">
                    <span className="text-emerald-800 font-semibold truncate">
                      Attached: {slideResourceUrl.split('/').pop()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSlideResourceUrl('')}
                      className="text-red-600 font-bold hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Step 3: Slide Images (Visual Diagrams / Screenshots on Slides) */}
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#0a192f] flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[#00994d]" />
                      3. Slide Images &amp; Visual Diagrams ({slideImages.length})
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Add PNG, JPG, or WebP images to illustrate concepts right inside the topic slide.
                    </p>
                  </div>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImage(f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0a192f] bg-white px-3 py-2 text-[11px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {uploadingImage ? 'Uploading...' : 'Add Slide Image'}
                  </button>
                </div>

                {slideImages.length > 0 && (
                  <div className="space-y-2.5">
                    {slideImages.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2.5"
                      >
                        <img
                          src={img.url}
                          alt={img.caption || `Slide visual ${idx + 1}`}
                          className="w-16 h-12 rounded object-cover border border-slate-200 flex-shrink-0"
                        />
                        <input
                          type="text"
                          value={img.caption}
                          onChange={(e) =>
                            setSlideImages((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, caption: e.target.value } : item
                              )
                            )
                          }
                          placeholder={`Caption for image ${idx + 1} (optional)`}
                          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSlideImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 4: Optional 48-Hour Class Video */}
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#0a192f] flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-[#00994d]" />
                      4. Topic Class Video (Optional · 48h Retention)
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Uploaded videos auto-remove after 48 hours; PDF &amp; slide images stay permanently.
                    </p>
                  </div>
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadVideo(f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingVideo}
                    onClick={() => videoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-[#0a192f] hover:border-[#0a192f] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#00994d]" />
                    {uploadingVideo ? 'Uploading...' : videoUrl ? 'Replace Video' : 'Upload Video'}
                  </button>
                </div>
                {videoUrl && (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2 text-[11px]">
                    <span className="text-[#0a192f] font-medium truncate">{videoUrl}</span>
                    <button
                      type="button"
                      onClick={() => setVideoUrl('')}
                      className="text-red-600 font-bold hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Publish Toggle & Submit */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Publish immediately to Student Dashboard
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-[#0a192f] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingPdf || uploadingImage || uploadingVideo}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00994d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#007d3f] disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving
                      ? 'Saving...'
                      : existingTopic
                        ? 'Save Topic Changes'
                        : 'Save & Publish Topic'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* RIGHT: LIVE STUDENT PREVIEW */}
          <div className="bg-[#f8fafc] p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#00994d]" />
                <span className="text-xs font-bold text-[#0a192f]">
                  Live Student Preview
                </span>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setPreviewTab('notes')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    previewTab === 'notes'
                      ? 'bg-[#0a192f] text-white'
                      : 'text-slate-600 hover:text-[#0a192f]'
                  }`}
                >
                  <Layers className="w-3 h-3 inline mr-1" />
                  Explanation &amp; Images
                </button>
                {slideResourceUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewTab('pdf')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      previewTab === 'pdf'
                        ? 'bg-[#0a192f] text-white'
                        : 'text-slate-600 hover:text-[#0a192f]'
                    }`}
                  >
                    <FileText className="w-3 h-3 inline mr-1" />
                    PDF Slides
                  </button>
                )}
                {videoUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewTab('video')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      previewTab === 'video'
                        ? 'bg-[#0a192f] text-white'
                        : 'text-slate-600 hover:text-[#0a192f]'
                    }`}
                  >
                    <PlayCircle className="w-3 h-3 inline mr-1" />
                    Video
                  </button>
                )}
              </div>
            </div>

            {/* Simulated Student Stage Card */}
            <div className="flex-1 rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-200 bg-white">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#00994d]">
                  Week {weekNumber} · Topic {orderIndex}
                </div>
                <h3 className="mt-0.5 text-base font-bold text-[#0a192f]">
                  {title.trim() || 'Untitled Topic'}
                </h3>
              </div>

              <div className="flex-1 overflow-y-auto">
                {previewTab === 'pdf' && slideResourceUrl ? (
                  <div className="bg-[#525659] h-[520px] w-full">
                    <iframe
                      src={`${slideResourceUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                      title="Topic PDF Preview"
                      className="w-full h-full border-0"
                    />
                  </div>
                ) : previewTab === 'video' && videoUrl ? (
                  <div className="bg-black aspect-video w-full flex items-center justify-center">
                    {videoUrl.startsWith('/api/uploads/videos/') ? (
                      <video
                        src={videoUrl}
                        controls
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <iframe
                        src={videoUrl}
                        title="Topic Video Preview"
                        className="w-full h-full border-0"
                        allowFullScreen
                      />
                    )}
                  </div>
                ) : (
                  <div className="p-5 space-y-5">
                    {slideImages.length > 0 && (
                      <div className="space-y-4">
                        {slideImages.map((img, idx) => (
                          <figure
                            key={`${img.url}-${idx}`}
                            className="rounded-xl border border-slate-200 overflow-hidden bg-[#f8fafc]"
                          >
                            <img
                              src={img.url}
                              alt={img.caption || `Topic slide ${idx + 1}`}
                              className="w-full max-h-[380px] object-contain bg-white"
                            />
                            {img.caption && (
                              <figcaption className="px-4 py-2.5 text-xs text-slate-600 border-t border-slate-200">
                                {img.caption}
                              </figcaption>
                            )}
                          </figure>
                        ))}
                      </div>
                    )}

                    {content.trim() ? (
                      <div className="prose prose-sm max-w-none text-slate-700 whitespace-pre-line text-sm leading-relaxed">
                        {content}
                      </div>
                    ) : slideImages.length === 0 ? (
                      <div className="py-16 text-center text-xs text-slate-400">
                        Start typing the topic explanation or attach slide images / PDF on the left to preview how students will see this topic.
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
