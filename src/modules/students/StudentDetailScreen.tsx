import React, { useEffect, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import { downloadDataUrl } from '@/services/faceCaptureUtils';
import { getPresignedReadUrls } from '@/services/storageService';

interface StudentDetailScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export const StudentDetailScreen: React.FC<StudentDetailScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, selectedEcapStudent, permissions, unreadCount } = useAppState();
  const { navigate, goBack, switchTab, activeTab } = useRouter();
  const [mlUrls, setMlUrls] = useState<Record<string, string>>({});
  const [refreshingMl, setRefreshingMl] = useState(false);

  const student = selectedEcapStudent;
  const extraction = student?.faceExtraction;

  useEffect(() => {
    if (!extraction) return;
    const keys: string[] = [];
    for (const f of extraction.frames) {
      if (f.r2Key || f.storageProvider === 'r2' || extraction.storageProvider === 'r2') {
        keys.push(f.r2Key || f.storagePath);
      }
    }
    if (extraction.previousVersions) {
      for (const ver of extraction.previousVersions) {
        for (const vf of ver.frames) {
          if (vf.r2Key || vf.storageProvider === 'r2' || ver.storageProvider === 'r2') {
            keys.push(vf.r2Key || vf.storagePath);
          }
        }
      }
    }
    if (keys.length === 0) return;
    let active = true;
    void getPresignedReadUrls(keys, 604800).then((fresh) => {
      if (active && Object.keys(fresh).length > 0) {
        setMlUrls(fresh);
      }
    });
    return () => {
      active = false;
    };
  }, [extraction]);

  if (!student) return null;

  const handleRefreshPresignedUrls = async () => {
    if (!extraction || refreshingMl) return;
    setRefreshingMl(true);
    const keys = extraction.frames.map((f) => f.r2Key || f.storagePath);
    const fresh = await getPresignedReadUrls(keys, 900);
    if (Object.keys(fresh).length > 0) {
      setMlUrls(fresh);
    }
    setRefreshingMl(false);
  };

  const handleDownloadAllPngs = () => {
    if (!extraction) return;
    extraction.frames.forEach((f, idx) => {
      window.setTimeout(() => {
        downloadDataUrl(f.storageUrl ?? f.dataUrl, f.fileName);
      }, idx * 180);
    });
  };

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Student face record"
        mode="child"
        onBack={() => goBack('students-directory')}
        backLabel="Back to Students"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin py-lg flex flex-col gap-lg">
        {/* ECAP Student Record Summary */}
        <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
          <header className="flex items-start justify-between gap-sm pb-md border-b border-outline">
            <div className="flex flex-col gap-xs min-w-0">
              <h1 className="font-title text-title-lg text-on-surface truncate">
                {student.name}
              </h1>
              <span className="font-mono text-label-md text-primary tabular-nums">
                {student.regNumber}
              </span>
            </div>
            {student.faceOnboarded ? (
              <Badge variant="success" icon="verified_user">
                Onboarded
              </Badge>
            ) : (
              <Badge variant="warning" icon="schedule">
                Pending scan
              </Badge>
            )}
          </header>

          <dl className="grid grid-cols-2 gap-md">
            <div className="flex flex-col gap-xs">
              <dt className="font-caption text-caption text-on-surface-variant">Department</dt>
              <dd className="font-label text-label-sm text-on-surface">
                {student.department ?? 'CSE'}
              </dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="font-caption text-caption text-on-surface-variant">Batch</dt>
              <dd className="font-label text-label-sm text-on-surface tabular-nums">
                {student.batch}
              </dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="font-caption text-caption text-on-surface-variant">Program</dt>
              <dd className="font-label text-label-sm text-on-surface">{student.program}</dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="font-caption text-caption text-on-surface-variant">Section</dt>
              <dd className="font-label text-label-sm text-on-surface">{student.section}</dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="font-caption text-caption text-on-surface-variant">
                Year / semester
              </dt>
              <dd className="font-label text-label-sm text-on-surface tabular-nums">
                {student.yearSemester}
              </dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="font-caption text-caption text-on-surface-variant">
                ECAP status
              </dt>
              <dd className="font-label text-label-sm text-success">
                {student.enrollmentStatus}
              </dd>
            </div>
          </dl>
        </article>

        {/* Extracted 3-Angle PNG Images */}
        {extraction ? (
          <>
            <section className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-title text-title-lg text-on-surface">
                  Extracted face PNGs (3)
                </h2>
                <button
                  type="button"
                  onClick={handleDownloadAllPngs}
                  className="min-h-[40px] px-md bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-sm inline-flex items-center gap-xs hover:bg-soft-cyan"
                >
                  <Icon name="download" className="text-[16px]" />
                  <span>Save all PNGs</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-sm">
                {extraction.frames.map((frame) => {
                  const frameKey = frame.r2Key || frame.storagePath;
                  const resolvedSrc =
                    mlUrls[frameKey] ??
                    frame.presignedGetUrl ??
                    frame.storageUrl ??
                    frame.dataUrl;
                  return (
                    <article
                      key={frame.angle}
                      className="bg-surface border border-outline rounded-lg p-xs shadow-[0_2px_10px_rgba(18,48,71,0.05)] flex flex-col gap-xs"
                    >
                      <img
                        src={resolvedSrc}
                        alt={frame.label}
                        className="w-full aspect-[8/9] object-cover rounded-sm border border-outline/60"
                      />
                      <span className="font-label text-[12px] text-on-surface truncate">
                        {frame.label}
                      </span>
                      <span className="font-caption text-[11px] text-on-surface-variant tabular-nums">
                        {frame.resolution ?? 'Lossless PNG'} · Q:{frame.qualityScore}% ·{' '}
                        {(frame.sizeBytes / 1024).toFixed(0)} KB
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadDataUrl(resolvedSrc, frame.fileName)}
                        className="min-h-[36px] w-full rounded-sm bg-surface-variant border border-outline font-caption text-[11px] text-primary hover:bg-primary-container"
                      >
                        Download PNG
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Recording & PNG File Structure */}
            <section className="flex flex-col gap-sm">
              <h2 className="font-title text-title-lg text-on-surface">
                Storage &amp; file structure
              </h2>
              <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
                <div className="bg-surface-variant border border-outline rounded-md p-md font-mono text-[12px] text-on-surface flex flex-col gap-1 overflow-x-auto">
                  <div className="flex items-center gap-xs font-semibold text-primary">
                    <Icon name="folder" className="text-[16px]" />
                    <span>{extraction.folderPath}/</span>
                  </div>
                  {extraction.frames.map((f) => (
                    <div key={f.angle} className="pl-4 flex items-center justify-between gap-sm">
                      <span className="truncate">├── {f.fileName}</span>
                      <span className="text-on-surface-variant shrink-0">
                        {(f.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  ))}
                  <div className="pl-4 flex items-center justify-between gap-sm">
                    <span className="truncate">├── {extraction.recordingFileName}</span>
                    <span className="text-on-surface-variant shrink-0">
                      {extraction.recordingDurationSec}s
                    </span>
                  </div>
                  <div className="pl-4 flex items-center justify-between gap-sm text-success">
                    <span className="truncate">└── extraction_metadata.json</span>
                    {extraction.metadataUrl ? (
                      <a
                        href={extraction.metadataUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline shrink-0"
                      >
                        View JSON
                      </a>
                    ) : (
                      <span>Synced</span>
                    )}
                  </div>
                </div>

                <dl className="flex flex-col gap-xs pt-xs border-t border-outline">
                  <div className="flex items-center justify-between gap-sm">
                    <dt className="font-caption text-caption text-on-surface-variant">
                      Object storage backend
                    </dt>
                    <dd className="flex items-center gap-xs">
                      <span className="font-label text-label-sm text-primary uppercase">
                        {extraction.storageProvider === 'r2'
                          ? 'Cloudflare R2 (Presigned)'
                          : extraction.storageProvider === 'firebase'
                            ? 'Firebase Storage'
                            : 'Local / Firestore'}
                      </span>
                      <button
                        type="button"
                        onClick={handleRefreshPresignedUrls}
                        disabled={refreshingMl}
                        className="px-xs py-1 rounded-sm bg-primary-container text-primary font-caption text-[11px] hover:bg-primary/15 disabled:opacity-50"
                      >
                        {refreshingMl ? 'Signing…' : 'Refresh ML URLs'}
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-sm">
                    <dt className="font-caption text-caption text-on-surface-variant">
                      Single-face &amp; identity match
                    </dt>
                    <dd className="font-label text-label-sm text-success tabular-nums">
                      1/1 Face · {extraction.identityConsistencyScore ?? 98}% Match
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-sm">
                    <dt className="font-caption text-caption text-on-surface-variant">
                      Environment (Light / Sharp)
                    </dt>
                    <dd className="font-label text-label-sm text-on-surface tabular-nums">
                      {extraction.lightingScore ?? 90}% / {extraction.sharpnessScore ?? 88}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-sm">
                    <dt className="font-caption text-caption text-on-surface-variant">
                      Embedding hash
                    </dt>
                    <dd className="font-mono text-label-sm text-on-surface tabular-nums">
                      {extraction.embeddingHash}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-sm">
                    <dt className="font-caption text-caption text-on-surface-variant">
                      Liveness &amp; quality
                    </dt>
                    <dd className="font-label text-label-sm text-success tabular-nums">
                      {extraction.livenessScore}% ({extraction.captureMode})
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-sm">
                    <dt className="font-caption text-caption text-on-surface-variant">
                      Enrollment version
                    </dt>
                    <dd className="font-mono text-label-sm text-primary font-semibold">
                      v{extraction.version ?? 1}
                      {extraction.previousVersions?.length
                        ? ` (${extraction.previousVersions.length} archived)`
                        : ''}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-sm">
                    <dt className="font-caption text-caption text-on-surface-variant">
                      Extracted at
                    </dt>
                    <dd className="font-caption text-caption text-on-surface tabular-nums">
                      {extraction.extractedAt}
                    </dd>
                  </div>
                </dl>
              </article>
            </section>

            {/* Archived Previous Versions */}
            {extraction.previousVersions && extraction.previousVersions.length > 0 && (
              <section className="flex flex-col gap-sm">
                <h2 className="font-title text-title-lg text-on-surface">
                  Previous enrollment versions ({extraction.previousVersions.length})
                </h2>
                <div className="flex flex-col gap-xs">
                  {[...extraction.previousVersions].reverse().map((ver) => (
                    <article
                      key={`${ver.version}-${ver.folderPath}`}
                      className="bg-surface border border-outline rounded-lg p-md flex flex-col gap-xs"
                    >
                      <div className="flex items-center justify-between gap-sm">
                        <span className="font-mono text-label-sm text-primary font-semibold">
                          Version v{ver.version}
                        </span>
                        <span className="font-caption text-[11px] text-on-surface-variant tabular-nums">
                          {ver.extractedAt} · Q:{ver.livenessScore}%
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-on-surface-variant truncate">
                        {ver.folderPath}/
                      </span>
                      <div className="flex items-center gap-xs pt-xs">
                        {ver.frames.map((vf) => {
                          const vfKey = vf.r2Key || vf.storagePath;
                          return (
                            <img
                              key={vf.angle}
                              src={mlUrls[vfKey] ?? vf.presignedGetUrl ?? vf.storageUrl ?? vf.dataUrl}
                              alt={`v${ver.version} ${vf.label}`}
                              className="w-10 h-10 rounded-sm object-cover border border-outline"
                            />
                          );
                        })}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <article className="bg-surface border border-outline rounded-lg p-xl text-center flex flex-col items-center gap-sm">
            <Icon name="no_photography" className="text-[32px] text-warning" />
            <h2 className="font-title text-title-lg text-on-surface">
              Face extraction pending
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Capture 3 angles (Front, Left, Right) to extract PNGs and save to Cloud
              Storage.
            </p>
          </article>
        )}

        {permissions.canOnboardStudent && (
          <button
            type="button"
            onClick={() => navigate('onboarding-scan')}
            className="w-full min-h-[52px] px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95"
          >
            <Icon name="refresh" className="text-[20px]" />
            <span>
              {student.faceOnboarded
                ? `Retake / Modify Face (save as v${(extraction?.version ?? 1) + 1})`
                : 'Start 3-angle face scan'}
            </span>
          </button>
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
