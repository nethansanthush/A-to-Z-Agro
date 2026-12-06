function toEmbedUrl(rawUrl: string): { kind: 'iframe' | 'video'; src: string } {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com')) {
      const id = u.searchParams.get('v');
      if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
      if (u.pathname.startsWith('/embed/')) return { kind: 'iframe', src: rawUrl };
    }
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
    }
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id) return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
    }
  } catch {
    // fallback to video element
  }
  return { kind: 'video', src: rawUrl };
}

export function VideoEmbed({ url, title }: { url: string; title: string }) {
  const { kind, src } = toEmbedUrl(url);

  if (kind === 'iframe') {
    return (
      <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
        <iframe
          src={src}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
      <video
        src={src}
        poster="/assets/background.jpg"
        controls
        preload="metadata"
        className="w-full h-full object-cover"
      >
        Your browser does not support video playback.
      </video>
    </div>
  );
}
