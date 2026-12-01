import { resolveGameReadyVideoByTitle } from "@/lib/game-ready-shared";
import { buildDrillLibraryEmbedUrl } from "@/lib/vimeo";

type GameReadyVimeoEmbedProps = {
  videoTitle: string;
};

export default function GameReadyVimeoEmbed({ videoTitle }: GameReadyVimeoEmbedProps) {
  const video = resolveGameReadyVideoByTitle(videoTitle);
  if (!video) {
    return (
      <p className="text-sm text-zinc-400">Video unavailable: {videoTitle}</p>
    );
  }

  const embedUrl = buildDrillLibraryEmbedUrl(video.url);
  return (
    <div className="aspect-video overflow-hidden rounded-2xl border border-[#2b3650] bg-black">
      <iframe
        src={embedUrl}
        title={video.title}
        className="h-full w-full"
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}
