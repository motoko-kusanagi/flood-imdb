import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {observer} from 'mobx-react-lite';
import type {TorrentProperties} from '@shared/types/Torrent';

export const MediaScore = observer(({torrent, source}: {torrent: TorrentProperties; source: 'IMDb' | 'Filmweb'}) => {
  const imdb = source === 'IMDb';
  const score = imdb ? torrent.imdbRating : torrent.filmwebRating;
  const href = imdb
    ? torrent.titlePreview
      ? `https://www.imdb.com/title/${torrent.titlePreview.id}/`
      : undefined
    : torrent.filmwebPath
      ? `https://www.filmweb.pl${torrent.filmwebPath}`
      : undefined;
  const label =
    score == null ? (
      href ? (
        source
      ) : (
        '—'
      )
    ) : (
      <>
        <span style={{color: '#e4ae27'}}>★</span> {score.toFixed(1)}
      </>
    );
  if (!href) return <span>{label}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${source} ${score?.toFixed(1) ?? ''} · ${torrent.titlePreview?.title ?? torrent.name}`}
      style={{pointerEvents: 'auto', textDecoration: 'none', color: 'inherit', padding: '5px 0', whiteSpace: 'nowrap'}}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      {label} <span style={{opacity: 0.65, fontSize: '0.85em'}}>↗</span>
    </a>
  );
});

const MediaTitle = observer(({torrent}: {torrent: TorrentProperties}) => {
  const media = torrent.titlePreview;
  const anchor = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [position, setPosition] = useState<{left: number; top: number; pinned: boolean}>();
  const clear = () => window.clearTimeout(timer.current);
  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setPosition(undefined);
  }, []);
  const show = (pinned: boolean) => {
    clear();
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const w = Math.min(448, window.innerWidth - 24);
    const h = Math.min(244, window.innerHeight - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - w - 12));
    const top = rect.bottom + 10 + h < window.innerHeight ? rect.bottom + 10 : Math.max(12, rect.top - h - 10);
    setPosition({left, top, pinned});
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!position) return;
    const dismiss = (e: Event) => {
      if (!anchor.current?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [position, close]);
  if (!media) return <span>{torrent.name}</span>;
  return (
    <span
      ref={anchor}
      style={{pointerEvents: 'auto'}}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse' && !position) {
          clear();
          timer.current = window.setTimeout(() => show(false), 320);
        }
      }}
      onPointerLeave={() => {
        clear();
        if (!position?.pinned) close();
      }}
    >
      <button
        type="button"
        aria-expanded={!!position}
        aria-label={`Preview · ${media.title}`}
        style={{
          color: 'inherit',
          cursor: 'pointer',
          background: 'none',
          border: 0,
          padding: '0 6px 0 0',
          fontSize: 16,
          verticalAlign: 'middle',
        }}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (position?.pinned) close();
          else show(true);
        }}
      >
        <span aria-hidden="true">🎬</span>
      </button>
      {torrent.name}
      {position &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              left: position.left,
              top: position.top,
              zIndex: 9999,
              pointerEvents: 'none',
              display: 'flex',
              gap: 15,
              width: 'min(448px, calc(100vw - 24px))',
              maxHeight: 'min(244px, calc(100vh - 24px))',
              overflow: 'hidden',
              boxSizing: 'border-box',
              borderRadius: 13,
              background: '#192432',
              color: '#f5f8fc',
              border: '1px solid #ffffff25',
              boxShadow: '0 14px 42px #0007',
              padding: 13,
              fontSize: 13,
              lineHeight: 1.42,
              textAlign: 'left',
              whiteSpace: 'normal',
            }}
          >
            <img
              alt=""
              referrerPolicy="no-referrer"
              src={`https://images.metahub.space/poster/small/${media.id}/img`}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              style={{width: '31%', aspectRatio: '2 / 3', borderRadius: 7, objectFit: 'cover', alignSelf: 'flex-start'}}
            />
            <div style={{minWidth: 0}}>
              <div style={{color: '#aec2d5', fontSize: 12}}>
                {[media.year, media.runtime].filter(Boolean).join('  ·  ')}
              </div>
              <strong
                className="media-preview-clamp"
                style={{
                  WebkitLineClamp: 2,
                  overflow: 'hidden',
                  fontSize: 18,
                  lineHeight: 1.25,
                  margin: '4px 0',
                }}
              >
                {media.title}
              </strong>
              <div style={{color: '#afc6db', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'}}>
                {media.genres}
              </div>
              <div
                style={{color: '#ffcf69', display: 'flex', gap: 10, fontWeight: 600, margin: '7px 0', flexWrap: 'wrap'}}
              >
                {torrent.imdbRating != null && <span>IMDb ★ {torrent.imdbRating.toFixed(1)}</span>}
                {torrent.filmwebRating != null && <span>Filmweb ★ {torrent.filmwebRating.toFixed(1)}</span>}
              </div>
              <div
                className="media-preview-clamp"
                style={{
                  WebkitLineClamp: 5,
                  overflow: 'hidden',
                  color: '#dbe3ec',
                }}
              >
                {media.description}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </span>
  );
});
export default MediaTitle;
