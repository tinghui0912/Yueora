import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Upload,
  Camera,
  FileMusic,
  RotateCw,
  X,
  Plus,
  Check,
  Music2,
  ChevronUp,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getScoreQuota, getImportQuota, getStorageQuota, getEffectiveScoreUsage } from '@/lib/commercialEntitlements';
import { checkoutPath } from '@/lib/commercial';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';
import {
  SOURCE_FILE_RULES,
  formatFileSize,
  validateSelectedFiles,
  readMusicXmlMetadata,
  stripFileExtension,
} from '@/lib/scoreFiles';
import { saveSourceAsset } from '@/lib/sourceAssetStore';
import { AppPage } from '@/components/patterns/AppPage';
import BackLink from '@/components/patterns/BackLink';
import { PageHeader } from '@/components/patterns/PageHeader';
import { SectionHeader } from '@/components/patterns/SectionHeader';
import { Stepper } from '@/components/patterns/Stepper';
import { ChoiceCard } from '@/components/patterns/ChoiceCard';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import FileThumbnail from '@/components/visuals/FileThumbnail';

const sources = [
  { id: 'pdf', icon: Upload, label: 'Upload PDF', desc: 'One or more PDF files from your device' },
  { id: 'images', icon: FileMusic, label: 'Upload images', desc: 'PNG or JPG photos of pages' },
  { id: 'camera', icon: Camera, label: 'Take photos', desc: 'Capture pages with your camera' },
  { id: 'musicxml', icon: Music2, label: 'Import MusicXML', desc: 'A digital score file (.musicxml, .xml, .mxl)' },
];

export default function AddScore() {
  const location = useLocation();
  const returnTo = getCurrentInternalLocation(location);
  const navigate = useNavigate();
  const createImport = usePrototypeStore((s) => s.createImport);
  const addInteractiveScore = usePrototypeStore((s) => s.addInteractiveScore);
  const folders = usePrototypeStore((s) => s.folders);
  const scores = usePrototypeStore((s) => s.scores);
  const imports = usePrototypeStore((s) => s.imports);
  const subscription = usePrototypeStore((s) => s.subscription);

  const { effectiveCount } = getEffectiveScoreUsage(scores, imports);
  const scoreQuota = getScoreQuota(subscription?.plan);
  const importQuota = getImportQuota(subscription?.plan);
  const storageQuota = getStorageQuota(subscription?.plan);
  const importsCount = subscription?.usage?.imports ?? 8;
  const isAtScoreLimit = !scoreQuota.isUnlimited && effectiveCount >= scoreQuota.limit;
  const isAtImportLimit = !importQuota.isUnlimited && importsCount >= importQuota.limit;

  const searchParams = new URLSearchParams(window.location.search);
  const initialSource = searchParams.get('source');

  const [step, setStep] = useState(() => (initialSource ? 2 : 1));
  const [source, setSource] = useState(initialSource || 'pdf');
  const [files, setFiles] = useState([]);
  const [musicXmlInfo, setMusicXmlInfo] = useState(null);
  const [details, setDetails] = useState({
    title: '',
    composer: '',
    instrument: 'Piano',
    tags: '',
    folder: '',
  });
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');
  const [createdImportId, setCreatedImportId] = useState(null);
  const [createdScoreId, setCreatedScoreId] = useState(null);

  // Camera hardware stream refs & states
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const filesRef = useRef(files);
  filesRef.current = files;
  const [cameraState, setCameraState] = useState('idle'); // 'idle' | 'requesting' | 'active' | 'error'
  const [cameraError, setCameraError] = useState('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('idle');
  };

  useEffect(() => {
    if (step !== 2 || source !== 'camera') {
      stopCamera();
    }
  }, [step, source]);

  useEffect(() => {
    return () => {
      stopCamera();
      filesRef.current.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
  }, []);

  const revokeUrls = (list) => {
    list.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
  };

  const handleSelectSource = (sourceId) => {
    if (isAtScoreLimit || isAtImportLimit) return;
    revokeUrls(files);
    stopCamera();
    setFiles([]);
    setMusicXmlInfo(null);
    setFileError('');
    setCameraError('');
    setSource(sourceId);
    setDetails({ title: '', composer: '', instrument: 'Piano', tags: '', folder: '' });
    setStep(2);
  };

  const processSelectedFiles = async (rawFileList) => {
    const mode = source === 'musicxml' ? 'musicxml' : source === 'images' || source === 'camera' ? 'images' : 'pdf';
    const existingForCheck = source === 'musicxml' ? [] : files;
    const { accepted, errors } = validateSelectedFiles(rawFileList, mode, existingForCheck);

    if (errors.length > 0) {
      setFileError(errors.join(' '));
    } else {
      setFileError('');
    }

    if (accepted.length === 0) return;

    if (source === 'musicxml') {
      const selected = accepted[0];
      revokeUrls(files);
      setFiles([selected]);
      const meta = await readMusicXmlMetadata(selected.file);
      setMusicXmlInfo(meta);
      setDetails((prev) => ({
        ...prev,
        title: prev.title || meta.title || stripFileExtension(selected.name),
        composer: prev.composer || meta.composer || '',
      }));
    } else {
      setFiles((prev) => [...prev, ...accepted]);
      setDetails((prev) => ({
        ...prev,
        title: prev.title || stripFileExtension(accepted[0].name),
      }));
    }
  };

  const handleFileInputChange = async (e) => {
    const selected = e.target.files;
    if (selected && selected.length > 0) {
      await processSelectedFiles(selected);
    }
    e.target.value = '';
  };

  const openFilePicker = () => {
    setFileError('');
    fileInputRef.current?.click();
  };

  const startCamera = async () => {
    setCameraError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      setCameraError('Camera capture is not supported in this browser or context. Choose PNG/JPG image files from your device instead.');
      return;
    }
    setCameraState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraState('active');
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch (err) {
      setCameraState('error');
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError('Camera permission was denied. Allow camera access in your browser or choose image files from your device.');
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraError('No camera device was detected. Choose PNG or JPG images from your device instead.');
      } else {
        setCameraError(err?.message || 'Unable to access camera. Choose PNG or JPG images from your device instead.');
      }
    }
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera preview is not ready yet. Wait a moment and try capturing again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError('Could not encode captured photo.');
        return;
      }
      const nextNum = filesRef.current.length + 1;
      const capturedFile = new File([blob], `camera-page-${nextNum}.jpg`, { type: 'image/jpeg' });
      processSelectedFiles([capturedFile]);
    }, 'image/jpeg', 0.9);
  };

  const removeFile = (id) => {
    setFiles((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
    if (source === 'musicxml') setMusicXmlInfo(null);
  };

  const rotate = (id) => setFiles((f) => f.map((x) => (x.id === id ? { ...x, rotated: !x.rotated } : x)));

  const moveUp = (id) =>
    setFiles((f) => {
      const i = f.findIndex((x) => x.id === id);
      if (i <= 0) return f;
      const arr = [...f];
      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      return arr;
    });

  const moveDown = (id) =>
    setFiles((f) => {
      const i = f.findIndex((x) => x.id === id);
      if (i < 0 || i >= f.length - 1) return f;
      const arr = [...f];
      [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      return arr;
    });

  const handleSubmitScore = async () => {
    if (!details.title.trim()) {
      setError('Add a title so you can find this score later.');
      return;
    }
    if (files.length === 0) {
      setFileError('Select at least one valid score file before continuing.');
      setStep(2);
      return;
    }
    if (isAtScoreLimit || isAtImportLimit) return;

    if (source === 'musicxml') {
      if (typeof addInteractiveScore === 'function') {
        addInteractiveScore({
          title: details.title,
          composer: details.composer,
          instrument: details.instrument,
          pages: files.length,
          measures: musicXmlInfo?.measureCount || 32,
          folder: details.folder,
          source: 'MusicXML',
        });
      }
      const newScore = usePrototypeStore.getState().scores[0];
      setCreatedScoreId(newScore?.id);
      setStep(5);
    } else {
      const persistedFiles = await Promise.all(
        files.map(async (f, idx) => {
          const assetId = f.id || `asset-${Date.now()}-${idx}`;
          if (f.file) {
            await saveSourceAsset(assetId, f.file);
          }
          return {
            id: f.id,
            assetId: f.file ? assetId : null,
            name: f.name,
            size: f.size,
            type: f.type || f.file?.type || '',
            mimeType: f.file?.type || f.type || '',
            rotated: Boolean(f.rotated),
          };
        })
      );
      createImport({
        title: details.title,
        composer: details.composer,
        instrument: details.instrument,
        pages: files.length,
        source: sources.find((s) => s.id === source)?.label || 'PDF',
        folder: details.folder,
        sourceFiles: persistedFiles,
      });
      const store = usePrototypeStore.getState();
      setCreatedImportId(store.imports[0]?.id);
      setStep(5);
    }
  };

  const fileRules = SOURCE_FILE_RULES[source] || SOURCE_FILE_RULES.pdf;

  return (
    <AppPage size="form">
      <PageHeader title="Add a score" />

      <Stepper
        current={step}
        steps={['Source', 'Files', 'Details', 'Confirm']}
        onStepClick={(s) => s < step && setStep(s)}
        className="mt-6"
      />

      {step >= 2 && step <= 4 && (
        <BackLink
          onClick={() => setStep((current) => Math.max(1, current - 1))}
          label="Back"
          aria-label="Go to previous step"
          className="mt-4"
          data-qa="add-score-workflow-back"
        />
      )}

      {/* Real hidden file input shared across file sources */}
      <input
        ref={fileInputRef}
        type="file"
        accept={fileRules.accept}
        multiple={fileRules.multiple}
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Choose score files"
        data-qa="add-score-file-input"
      />

      <div className="mt-6">
        {/* Step 1 — Choose Source */}
        {step === 1 && (
          <div className="space-y-6">
            {isAtScoreLimit && (
              <Surface padding="md" className="p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertCircle className="icon-sm text-ink-primary shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <h3 className="type-body-small font-medium text-ink-primary">
                      Repertoire limit reached ({effectiveCount} of {scoreQuota.limit} scores)
                    </h3>
                    <p className="mt-1 type-metadata text-ink-secondary">
                      Your current plan has room for {scoreQuota.limit} scores. An active import also reserves a place in your Repertoire.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button intent="primary" size="sm" asChild>
                    <Link to={checkoutPath('plus', 'monthly')} state={{ returnTo }}>Upgrade to Plus</Link>
                  </Button>
                  <Button intent="secondary" size="sm" asChild>
                    <Link to="/library">Manage Repertoire</Link>
                  </Button>
                </div>
              </Surface>
            )}

            {!isAtScoreLimit && isAtImportLimit && (
              <Surface padding="md" className="p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertCircle className="icon-sm text-ink-primary shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <h3 className="type-body-small font-medium text-ink-primary">
                      Monthly import limit reached ({importsCount} of {importQuota.label})
                    </h3>
                    <p className="mt-1 type-metadata text-ink-secondary">
                      You have used all import allowances for this billing cycle. Upgrade to continue adding sheet music.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button intent="primary" size="sm" asChild>
                    <Link to={checkoutPath('plus', 'monthly')} state={{ returnTo }}>Upgrade to continue importing</Link>
                  </Button>
                </div>
              </Surface>
            )}

            <div>
              <h2 className="type-subsection text-ink-primary">How would you like to add it?</h2>
              <p className="mt-1 type-body-small text-ink-secondary">
                Select files from your device or capture pages with your camera.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {sources.map((s) => {
                const isBlocked = isAtScoreLimit || isAtImportLimit;
                return (
                  <ChoiceCard
                    key={s.id}
                    icon={s.icon}
                    title={s.label}
                    description={isBlocked ? (isAtScoreLimit ? 'Repertoire limit reached' : 'Import limit reached') : s.desc}
                    mode="action"
                    selected={source === s.id}
                    disabled={isBlocked}
                    onClick={() => !isBlocked && handleSelectSource(s.id)}
                  />
                );
              })}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Surface radius="control" className="flex items-center justify-between px-4 py-3 type-metadata">
                <span className="text-ink-secondary">Monthly imports</span>
                <span className="font-medium text-ink-primary">
                  {importsCount} of {importQuota.label}
                </span>
              </Surface>
              <Surface radius="control" className="flex items-center justify-between px-4 py-3 type-metadata">
                <span className="text-ink-secondary">Cloud storage</span>
                <span className="font-medium text-ink-primary">
                  {subscription?.usage?.storage || '1.2 GB'} of {storageQuota.limit}
                </span>
              </Surface>
            </div>
          </div>
        )}

        {/* Step 2 — Manage Real Files / Camera */}
        {step === 2 && (
          <div className="space-y-6">
            <SectionHeader
              title={
                source === 'camera'
                  ? 'Capture score pages'
                  : source === 'musicxml'
                  ? 'Digital score selection'
                  : 'Select your files'
              }
              description={
                source === 'camera'
                  ? 'Allow camera access to snap pages, or choose existing image files from your device.'
                  : source === 'musicxml'
                  ? 'Choose a .musicxml, .xml, or .mxl file (up to 50 MB) from your device.'
                  : 'Select real PDF or image files from your device, then reorder, rotate, or remove pages before continuing.'
              }
            />

            {fileError && (
              <Notice role="alert" tone="danger" padding="sm" className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 icon-sm shrink-0" />
                <div className="flex-1 type-body-small">{fileError}</div>
                <IconButton
                  icon={X}
                  size="xs"
                  tone="quiet"
                  label="Dismiss error"
                  onClick={() => setFileError('')}
                />
              </Notice>
            )}

            {/* Source: MusicXML */}
            {source === 'musicxml' ? (
              <div className="space-y-4">
                {files.length === 0 ? (
                  <Notice tone="dashed" padding="lg" className="text-center space-y-3">
                    <Music2 className="mx-auto icon-lg text-ink-tertiary" />
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">Select a MusicXML file</p>
                      <p className="mt-1 type-metadata text-ink-secondary">
                        Supports .musicxml, .xml, and .mxl files up to 50 MB.
                      </p>
                    </div>
                    <Button intent="primary" size="md" onClick={openFilePicker}>
                      <Upload className="icon-sm" /> Choose MusicXML file
                    </Button>
                  </Notice>
                ) : (
                  <Surface padding="md" className="p-5">
                    <div className="flex items-start gap-4">
                      <Surface tone="canvas" radius="control" className="flex h-12 w-12 shrink-0 items-center justify-center">
                        <Music2 className="icon-md text-ink-primary" />
                      </Surface>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="type-body-small font-medium text-ink-primary truncate">
                            {files[0].name}
                          </p>
                          <Badge variant="secondary" className="type-caption">
                            Validated locally
                          </Badge>
                        </div>
                        <p className="mt-1 type-metadata text-ink-secondary">
                          {formatFileSize(files[0].size)} · {musicXmlInfo?.formatLabel || 'MusicXML'}
                          {musicXmlInfo?.measureCount ? ` · ${musicXmlInfo.measureCount} measures detected` : ''}
                        </p>
                        {musicXmlInfo?.composer && (
                          <p className="mt-1 type-caption text-ink-tertiary">
                            Embedded composer: {musicXmlInfo.composer}
                          </p>
                        )}
                      </div>
                      <IconButton
                        icon={X}
                        size="sm"
                        tone="quiet"
                        label={`Remove ${files[0].name}`}
                        onClick={() => removeFile(files[0].id)}
                      />
                    </div>
                    <div className="mt-3">
                      <Button intent="secondary" size="xs" onClick={openFilePicker}>
                        Replace file
                      </Button>
                    </div>
                  </Surface>
                )}

                <p className="type-metadata text-ink-tertiary">
                  Selected files are validated locally in your browser. Optical recognition is bypassed for MusicXML files.
                </p>
              </div>
            ) : source === 'camera' ? (
              /* Source: Camera Capture */
              <div className="space-y-4">
                <Surface tone="canvas" padding="lg" className="relative aspect-[4/3] overflow-hidden flex flex-col items-center justify-center text-center">
                  {cameraState === 'active' ? (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <Notice tone="dashed" className="relative z-10 pointer-events-none px-4 py-2">
                        <span className="type-caption text-ink-primary">Align sheet within frame</span>
                      </Notice>
                      <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-2">
                        <Button intent="primary" size="md" onClick={captureCameraFrame}>
                          <Camera className="icon-sm" /> Capture page {files.length + 1}
                        </Button>
                        <Button intent="secondary" size="md" onClick={stopCamera}>
                          Stop camera
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <Notice tone="dashed" className="absolute inset-6 pointer-events-none flex items-center justify-center">
                        <span className="type-caption text-ink-tertiary px-3 py-1">
                          Camera viewfinder
                        </span>
                      </Notice>
                      <Camera className="icon-xl text-ink-tertiary mb-3" />
                      <p className="type-body-small text-ink-secondary max-w-xs">
                        {cameraError || 'Enable your device camera to capture sheet music pages, or pick existing photos from storage.'}
                      </p>
                      <div className="mt-6 z-10 flex flex-wrap items-center justify-center gap-2">
                        <Button
                          intent="primary"
                          size="md"
                          disabled={cameraState === 'requesting'}
                          onClick={startCamera}
                        >
                          <Camera className="icon-sm" />
                          <span>{cameraState === 'requesting' ? 'Requesting camera…' : 'Enable camera'}</span>
                        </Button>
                        <Button intent="secondary" size="md" onClick={openFilePicker}>
                          <Upload className="icon-sm" /> Choose images instead
                        </Button>
                      </div>
                    </>
                  )}
                </Surface>

                <div>
                  <p className="type-label text-ink-primary mb-2">Captured or chosen pages ({files.length})</p>
                  <div className="flex items-center gap-3 overflow-x-auto pb-2 min-h-[5rem]">
                    {files.map((f, i) => (
                      <Surface key={f.id} radius="control" className="relative flex-shrink-0 p-2 flex flex-col items-center gap-1">
                        {f.previewUrl ? (
                          <Surface radius="control" border="none" className="h-16 w-12 overflow-hidden">
                            <img src={f.previewUrl} alt={f.name} className="h-full w-full object-cover" />
                          </Surface>
                        ) : (
                          <FileThumbnail seed={f.id} className="h-16 w-12 rounded-control" />
                        )}
                        <span className="max-w-16 truncate type-caption text-ink-secondary" title={f.name}>
                          Page {i + 1}
                        </span>
                        <span className="absolute -top-1.5 -right-1.5">
                          <IconButton
                            icon={X}
                            size="xs"
                            tone="outline"
                            onClick={() => removeFile(f.id)}
                            label={`Remove ${f.name}`}
                          />
                        </span>
                      </Surface>
                    ))}
                    {files.length === 0 && (
                      <p className="type-metadata text-ink-tertiary italic py-2">
                        No pages added yet. Capture a photo above or choose image files from your device.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Source: PDF & Images Real File Picker Flow */
              <div className="space-y-4">
                {files.length === 0 ? (
                  <Notice tone="dashed" padding="lg" className="text-center space-y-3">
                    <Upload className="mx-auto icon-lg text-ink-tertiary" />
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        {source === 'images' ? 'Select sheet music photos' : 'Select PDF score files'}
                      </p>
                      <p className="mt-1 type-metadata text-ink-secondary">
                        Accepted: {fileRules.label} · Up to {formatFileSize(50 * 1024 * 1024)} per file.
                      </p>
                    </div>
                    <Button intent="primary" size="md" onClick={openFilePicker} data-qa="choose-files-btn">
                      <Upload className="icon-sm" />
                      <span>{source === 'images' ? 'Choose images' : 'Choose PDF files'}</span>
                    </Button>
                  </Notice>
                ) : (
                  <>
                    <div className="space-y-2">
                      {files.map((f, i) => (
                        <Surface
                          key={f.id}
                          tone="panel"
                          border="subtle"
                          padding="sm"
                          className="flex items-center gap-3"
                        >
                          {f.previewUrl ? (
                            <Surface radius="control" border="none" className="h-14 w-12 shrink-0 overflow-hidden">
                              <img src={f.previewUrl} alt={f.name} className="h-full w-full object-cover" />
                            </Surface>
                          ) : (
                            <FileThumbnail seed={f.id} className="h-14 w-12 shrink-0 rounded-control" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="type-body-small font-medium text-ink-primary truncate">
                              {f.name}
                              {f.rotated && (
                                <span className="ml-2 type-metadata text-ink-secondary font-normal">
                                  (rotated 90°)
                                </span>
                              )}
                            </p>
                            <p className="type-metadata text-ink-secondary">
                              Page {i + 1} of {files.length} · {formatFileSize(f.size)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <IconButton
                              icon={ChevronUp}
                              size="sm"
                              tone="quiet"
                              label={`Move ${f.name} up`}
                              disabled={i === 0}
                              onClick={() => moveUp(f.id)}
                            />
                            <IconButton
                              icon={ChevronDown}
                              size="sm"
                              tone="quiet"
                              label={`Move ${f.name} down`}
                              disabled={i === files.length - 1}
                              onClick={() => moveDown(f.id)}
                            />
                            <IconButton
                              icon={RotateCw}
                              size="sm"
                              tone="quiet"
                              label={`Rotate ${f.name}`}
                              onClick={() => rotate(f.id)}
                            />
                            <IconButton
                              icon={X}
                              size="sm"
                              tone="danger"
                              label={`Remove ${f.name}`}
                              onClick={() => removeFile(f.id)}
                            />
                          </div>
                        </Surface>
                      ))}
                    </div>

                    <div>
                      <Button intent="secondary" size="sm" onClick={openFilePicker}>
                        <Plus className="icon-sm" />
                        <span>{source === 'images' ? 'Add more photos' : 'Add more PDF files'}</span>
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            <Separator />
            <div className="flex justify-end pt-4">
              <Button intent="primary" onClick={() => setStep(3)} disabled={files.length === 0}>
                Continue
              </Button>
            </div>
          </div>
        )}

        {/* Step 3 — Score Details */}
        {step === 3 && (
          <div className="space-y-6">
            <SectionHeader
              title="Score details"
              description={
                source === 'musicxml'
                  ? 'Confirm or edit the score details extracted or derived from your selected file.'
                  : 'Provide a title and optional metadata before starting.'
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Title"
                htmlFor="title"
                required
                error={error}
                className="sm:col-span-2"
              >
                <Input
                  id="title"
                  value={details.title}
                  hasError={Boolean(error)}
                  onChange={(e) => {
                    setDetails({ ...details, title: e.target.value });
                    setError('');
                  }}
                  placeholder="e.g. Clair de Lune, Moonlight Sonata"
                />
              </Field>

              <Field label="Composer (optional)" htmlFor="composer">
                <Input
                  id="composer"
                  value={details.composer}
                  onChange={(e) => setDetails({ ...details, composer: e.target.value })}
                  placeholder="e.g. Claude Debussy"
                />
              </Field>

              <Field label="Instrument" htmlFor="instrument">
                <Input
                  id="instrument"
                  value={details.instrument}
                  onChange={(e) => setDetails({ ...details, instrument: e.target.value })}
                  placeholder="Piano"
                />
              </Field>

              <Field label="Tags (optional)" htmlFor="tags" description="Comma-separated">
                <Input
                  id="tags"
                  value={details.tags}
                  onChange={(e) => setDetails({ ...details, tags: e.target.value })}
                  placeholder="Classical, Recital, Étude"
                />
              </Field>

              <Field label="Save to folder (optional)" htmlFor="folder">
                <NativeSelect
                  id="folder"
                  value={details.folder}
                  onChange={(e) => setDetails({ ...details, folder: e.target.value })}
                >
                  <option value="">No folder (All music)</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <Separator />
            <div className="flex justify-end pt-4">
              <Button intent="primary" onClick={() => setStep(4)}>
                Review &amp; confirm
              </Button>
            </div>
          </div>
        )}

        {/* Step 4 — Confirmation Overview */}
        {step === 4 && (
          <div className="space-y-6">
            <SectionHeader
              title={source === 'musicxml' ? 'Review & add score' : 'Review & confirm'}
              description={
                source === 'musicxml'
                  ? 'Confirm details before adding this local MusicXML score to your Repertoire.'
                  : 'Confirm details before queueing this import in background processing.'
              }
            />

            <Surface tone="panel" padding="md" className="space-y-4">
              <div className="flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <h3 className="type-section-title text-ink-primary truncate">
                    {details.title || 'Untitled score'}
                  </h3>
                  <p className="type-body-small text-ink-secondary mt-0.5">
                    {details.composer || 'Unknown composer'} · {details.instrument || 'Piano'}
                  </p>
                </div>
                <Badge variant="secondary" className="type-caption">
                  {sources.find((s) => s.id === source)?.label || 'PDF'}
                </Badge>
              </div>

              <Separator />
              <div className="pt-3 grid grid-cols-2 gap-4 type-metadata">
                <div>
                  <span className="type-caption text-ink-tertiary">
                    {source === 'musicxml' ? 'Selected file' : 'Selected files'}
                  </span>
                  <p className="type-body-small font-medium text-ink-primary mt-0.5 truncate">
                    {files.length === 1 ? files[0].name : `${files.length} files (${files.map((f) => f.name).join(', ')})`}
                  </p>
                </div>
                <div>
                  <span className="type-caption text-ink-tertiary">Target folder</span>
                  <p className="type-body-small font-medium text-ink-primary mt-0.5">
                    {folders.find((f) => f.id === details.folder)?.name || 'None (All music)'}
                  </p>
                </div>
              </div>

              <p className="type-metadata text-ink-secondary pt-2">
                {source === 'musicxml'
                  ? 'Files were validated locally on your device. No remote server upload or cloud recognition backend is connected in this local build.'
                  : 'Files were validated locally on your device. Background processing runs in your browser store so you can navigate freely across Yueora while it progresses.'}
              </p>
            </Surface>

            <Separator />
            <div className="flex justify-end pt-4">
              <Button
                intent="primary"
                onClick={handleSubmitScore}
                disabled={isAtScoreLimit || isAtImportLimit}
              >
                {source === 'musicxml' ? 'Add to Repertoire' : 'Queue import'}
              </Button>
            </div>
          </div>
        )}

        {/* Step 5 — Confirmation */}
        {step === 5 && (
          <Surface tone="panel" padding="lg" className="space-y-5 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <Surface tone="canvas" radius="control" className="flex h-10 w-10 items-center justify-center">
                <Check className="icon-lg text-brand" />
              </Surface>
              <div>
                <h2 className="type-section-title text-ink-primary">
                  {source === 'musicxml' ? 'Added to your Repertoire' : 'Import queued'}
                </h2>
                <p className="type-body-small text-ink-secondary">
                  {details.title || 'Untitled score'} · {source === 'musicxml' ? 'Local MusicXML' : `${files.length} ${files.length === 1 ? 'file' : 'files'}`}
                </p>
              </div>
            </div>

            {source === 'musicxml' ? (
              <p className="type-body-small text-ink-secondary">
                Your MusicXML score has been saved to local browser storage. You can open its score page or begin practicing.
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <div className="flex justify-between type-metadata text-ink-secondary">
                    <span>Background processing queued…</span>
                    <span>Running</span>
                  </div>
                  <Progress value={25} />
                </div>

                <p className="type-body-small text-ink-secondary">
                  This import runs in the background across routes. We&apos;ll notify you when it needs review or completes. (Simulated locally; no remote server OCR.)
                </p>
              </>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button intent="secondary" onClick={() => navigate('/library')}>
                Back to Repertoire
              </Button>
              {source === 'musicxml' ? (
                <Button
                  intent="primary"
                  onClick={() => navigate(createdScoreId ? `/score/${createdScoreId}` : '/library')}
                >
                  Open score
                </Button>
              ) : (
                <Button
                  intent="primary"
                  onClick={() =>
                    navigate(createdImportId ? `/imports/${createdImportId}` : '/imports')
                  }
                >
                  View import
                </Button>
              )}
            </div>
          </Surface>
        )}
      </div>
    </AppPage>
  );
}
