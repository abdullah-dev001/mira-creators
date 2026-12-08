import { Download, ExternalLink, FileText, Play } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useFileUrl, type BrandFile } from "../api";
import { FILE_TYPES, drivePreviewUrl, isDriveUrl, type FileMime } from "../files";
import { brandFileLabel, kindLabel } from "../format";

type FileLike = Pick<BrandFile, "storage_path" | "external_url" | "mime" | "kind" | "version"> & {
  file_name?: string | null;
};

type Props = {
  file: FileLike;
  download?: boolean;
  /** Brand-facing: never show the original file name, only "Preview v1" / "Final v1". */
  brand?: boolean;
};

/** One file version: Drive embed (videos), image, or PDF link. URLs are signed and short-lived. */
export function FilePreview({ file, download, brand }: Props) {
  const label = brand ? brandFileLabel(file.kind, file.version) : null;
  const ext = FILE_TYPES[file.mime as FileMime];
  const name = label
    ? `${label.toLowerCase().replace(/\s+/g, "-")}${ext ? `.${ext}` : ""}`
    : (file.file_name ?? null);
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">
        {label ?? (
          <>
            v{file.version} · {kindLabel(file.kind)}
            {file.file_name ? ` · ${file.file_name}` : ""}
          </>
        )}
      </p>
      {file.external_url ? (
        <DriveFile url={file.external_url} />
      ) : file.storage_path ? (
        <StoredFile
          path={file.storage_path}
          mime={file.mime}
          name={name}
          alt={label ?? file.file_name ?? "Deliverable image"}
          download={download}
        />
      ) : null}
    </div>
  );
}

function DriveFile({ url }: { url: string }) {
  const [show, setShow] = useState(false);
  if (!isDriveUrl(url)) return null;
  const embed = drivePreviewUrl(url);
  return (
    <div className="space-y-2">
      {show && embed && (
        <iframe
          src={embed}
          title="Video preview"
          loading="lazy"
          allow="autoplay; fullscreen"
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
          className="aspect-[9/16] max-h-[70dvh] w-full rounded-md border border-border bg-inset"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {embed && !show && (
          <Button variant="outline" size="sm" onClick={() => setShow(true)}>
            <Play aria-hidden="true" className="size-4" />
            Preview
          </Button>
        )}
        <ButtonLink
          variant="quiet"
          size="sm"
          href={url}
          rel="noopener noreferrer nofollow"
          referrerPolicy="no-referrer"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          Open in Drive
        </ButtonLink>
      </div>
    </div>
  );
}

function StoredFile({
  path,
  mime,
  name,
  alt,
  download,
}: {
  path: string;
  mime: string | null;
  name: string | null;
  alt: string;
  download?: boolean;
}) {
  const url = useFileUrl(path);
  const downloadUrl = useFileUrl(download ? path : null, name ?? "file");
  if (url.isPending) return <Skeleton className="h-40" />;
  if (url.isError) return <p className="text-sm text-danger">Could not load this file.</p>;
  return (
    <div className="space-y-2">
      {mime?.startsWith("image/") ? (
        <a href={url.data} target="_blank" rel="noopener noreferrer">
          <img
            src={url.data}
            alt={alt}
            loading="lazy"
            className="max-h-80 w-full rounded-md border border-border bg-inset object-contain"
          />
        </a>
      ) : (
        <ButtonLink variant="outline" size="sm" href={url.data}>
          <FileText aria-hidden="true" className="size-4" />
          Open PDF
        </ButtonLink>
      )}
      {download && downloadUrl.data && (
        <ButtonLink variant="quiet" size="sm" href={downloadUrl.data}>
          <Download aria-hidden="true" className="size-4" />
          Download
        </ButtonLink>
      )}
    </div>
  );
}
