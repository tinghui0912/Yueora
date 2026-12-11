import React from 'react';

/**
 * NotationGlyph — Monochrome SVG symbol library for MuseScore/Dorico-grade
 * note durations, rests, accidentals, clefs, barlines, repeats, articulations,
 * dynamics, and ornaments using inherited currentColor.
 */
export function NotationGlyph({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      {renderGlyphBody(name)}
    </svg>
  );
}

function renderGlyphBody(name) {
  switch (name) {
    case 'note-whole':
      return (
        <>
          <ellipse cx="12" cy="13" rx="5.5" ry="3.8" stroke="currentColor" strokeWidth="1.8" />
          <ellipse cx="12" cy="13" rx="2.4" ry="2.2" transform="rotate(-22 12 13)" stroke="currentColor" strokeWidth="1.1" />
        </>
      );
    case 'note-half':
      return (
        <>
          <ellipse cx="9.5" cy="16.5" rx="4.2" ry="3" transform="rotate(-18 9.5 16.5)" stroke="currentColor" strokeWidth="1.7" />
          <line x1="13.4" y1="16" x2="13.4" y2="4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'note-quarter':
      return (
        <>
          <ellipse cx="9.5" cy="16.5" rx="4.2" ry="3" transform="rotate(-18 9.5 16.5)" fill="currentColor" />
          <line x1="13.4" y1="16" x2="13.4" y2="4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    case 'note-eighth':
      return (
        <>
          <ellipse cx="9" cy="17" rx="4" ry="2.8" transform="rotate(-18 9 17)" fill="currentColor" />
          <line x1="12.6" y1="16.5" x2="12.6" y2="4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M12.6 4.8 C16.5 6.5, 17.5 10, 15.6 13" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    case 'note-sixteenth':
      return (
        <>
          <ellipse cx="9" cy="17.2" rx="3.9" ry="2.7" transform="rotate(-18 9 17.2)" fill="currentColor" />
          <line x1="12.5" y1="16.5" x2="12.5" y2="4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M12.5 4.4 C16.4 6, 17.4 8.8, 15.6 11.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M12.5 8.2 C16.4 9.8, 17.4 12.6, 15.6 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'note-thirtysecond':
      return (
        <>
          <ellipse cx="8.8" cy="17.5" rx="3.7" ry="2.6" transform="rotate(-18 8.8 17.5)" fill="currentColor" />
          <line x1="12.1" y1="16.8" x2="12.1" y2="3.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12.1 4 C15.8 5.2, 16.8 7.4, 15.2 9.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12.1 7.2 C15.8 8.4, 16.8 10.6, 15.2 12.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12.1 10.4 C15.8 11.6, 16.8 13.8, 15.2 15.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case 'rest-whole':
      return (
        <>
          <line x1="4" y1="10" x2="20" y2="10" stroke="currentColor" strokeWidth="1.3" />
          <rect x="8.5" y="10" width="7" height="3.8" fill="currentColor" />
        </>
      );
    case 'rest-half':
      return (
        <>
          <line x1="4" y1="14" x2="20" y2="14" stroke="currentColor" strokeWidth="1.3" />
          <rect x="8.5" y="10.2" width="7" height="3.8" fill="currentColor" />
        </>
      );
    case 'rest-quarter':
      return (
        <path
          d="M10.5 5.5 L13.8 9.2 L10.2 12.2 L14 15.5 C11.5 16.2, 10.2 18.2, 12.6 19.6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'rest-eighth':
      return (
        <>
          <circle cx="9.6" cy="9" r="1.8" fill="currentColor" />
          <path d="M10.2 9.5 C12.5 10.2, 13.8 9.2, 14.5 7.5 L11.2 18.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    case 'rest-sixteenth':
      return (
        <>
          <circle cx="10.4" cy="7.5" r="1.6" fill="currentColor" />
          <circle cx="9.2" cy="12" r="1.6" fill="currentColor" />
          <path d="M11 8 C13 8.6, 14.2 7.8, 14.8 6.4 L10.8 19.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'rest-thirtysecond':
      return (
        <>
          <circle cx="11" cy="6.2" r="1.4" fill="currentColor" />
          <circle cx="9.8" cy="10.2" r="1.4" fill="currentColor" />
          <circle cx="8.6" cy="14.2" r="1.4" fill="currentColor" />
          <path d="M15 5 L10.5 19.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case 'dot-single':
      return <circle cx="12" cy="12" r="2.6" fill="currentColor" />;
    case 'dot-double':
      return (
        <>
          <circle cx="8.5" cy="12" r="2.3" fill="currentColor" />
          <circle cx="15.5" cy="12" r="2.3" fill="currentColor" />
        </>
      );
    case 'tuplet':
    case 'triplet':
    case 'quintuplet': {
      const label = name === 'triplet' ? '3' : name === 'quintuplet' ? '5' : 'n';
      return (
        <>
          <path d="M4 9 V6.5 H9.2 M14.8 6.5 H20 V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <text x="12" y="10.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">{label}</text>
          <circle cx="7.5" cy="16.5" r="2" fill="currentColor" />
          <circle cx="12" cy="16.5" r="2" fill="currentColor" />
          <circle cx="16.5" cy="16.5" r="2" fill="currentColor" />
        </>
      );
    }
    case 'acc-sharp':
      return <text x="12" y="17.5" textAnchor="middle" fontSize="16" fontWeight="600" fill="currentColor">♯</text>;
    case 'acc-flat':
      return <text x="12" y="17.5" textAnchor="middle" fontSize="16" fontWeight="600" fill="currentColor">♭</text>;
    case 'acc-natural':
      return <text x="12" y="17.5" textAnchor="middle" fontSize="16" fontWeight="600" fill="currentColor">♮</text>;
    case 'acc-double-sharp':
      return <text x="12" y="16.5" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor">𝄪</text>;
    case 'acc-double-flat':
      return <text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor">♭♭</text>;
    case 'chord':
      return (
        <>
          <ellipse cx="9" cy="17.5" rx="3.4" ry="2.2" transform="rotate(-18 9 17.5)" fill="currentColor" />
          <ellipse cx="9" cy="12" rx="3.4" ry="2.2" transform="rotate(-18 9 12)" fill="currentColor" />
          <ellipse cx="9" cy="6.5" rx="3.4" ry="2.2" transform="rotate(-18 9 6.5)" fill="currentColor" />
          <line x1="12.2" y1="17" x2="12.2" y2="4.5" stroke="currentColor" strokeWidth="1.6" />
        </>
      );
    case 'grace':
      return (
        <>
          <ellipse cx="8" cy="16.5" rx="2.6" ry="1.8" transform="rotate(-18 8 16.5)" fill="currentColor" />
          <line x1="10.4" y1="16" x2="10.4" y2="7.5" stroke="currentColor" strokeWidth="1.3" />
          <line x1="7.2" y1="12" x2="13" y2="8.5" stroke="currentColor" strokeWidth="1.3" />
          <ellipse cx="16.5" cy="15" rx="3.4" ry="2.4" transform="rotate(-18 16.5 15)" fill="currentColor" />
          <line x1="19.6" y1="14.5" x2="19.6" y2="5" stroke="currentColor" strokeWidth="1.6" />
        </>
      );
    case 'tie':
      return (
        <>
          <circle cx="6.5" cy="11" r="2.6" fill="currentColor" />
          <circle cx="17.5" cy="11" r="2.6" fill="currentColor" />
          <path d="M6.5 15 C9.5 19, 14.5 19, 17.5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'slur':
      return (
        <>
          <circle cx="5.5" cy="14" r="2.2" fill="currentColor" />
          <circle cx="12" cy="10.5" r="2.2" fill="currentColor" />
          <circle cx="18.5" cy="14" r="2.2" fill="currentColor" />
          <path d="M5 9 C9 4, 15 4, 19 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'beam':
      return (
        <>
          <circle cx="7" cy="16.5" r="2.5" fill="currentColor" />
          <circle cx="16.5" cy="15" r="2.5" fill="currentColor" />
          <line x1="9.2" y1="16" x2="9.2" y2="6.5" stroke="currentColor" strokeWidth="1.5" />
          <line x1="18.7" y1="14.5" x2="18.7" y2="5" stroke="currentColor" strokeWidth="1.5" />
          <line x1="8.8" y1="6.5" x2="19.1" y2="5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        </>
      );
    case 'clef-treble':
      return (
        <text x="12" y="18.5" textAnchor="middle" fontSize="19" fill="currentColor">𝄞</text>
      );
    case 'clef-bass':
      return (
        <text x="12" y="17.5" textAnchor="middle" fontSize="16" fill="currentColor">𝄢</text>
      );
    case 'key-c':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">0♯</text>;
    case 'key-sharp':
      return <text x="12" y="16" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor">♯♯</text>;
    case 'key-flat':
      return <text x="12" y="16" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor">♭♭</text>;
    case 'key-custom':
    case 'key-change':
      return <text x="12" y="16" textAnchor="middle" fontSize="12" fontWeight="600" fill="currentColor">♯/♭</text>;
    case 'time-2-4':
    case 'time-3-4':
    case 'time-4-4':
    case 'time-5-4':
    case 'time-6-8':
    case 'time-7-8':
    case 'time-9-8':
    case 'time-12-8': {
      const parts = name.replace('time-', '').split('-');
      return (
        <>
          <text x="12" y="11" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">{parts[0]}</text>
          <text x="12" y="19.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">{parts[1]}</text>
        </>
      );
    }
    case 'time-common':
      return <text x="12" y="16.5" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor">C</text>;
    case 'time-cut':
      return <text x="12" y="16.5" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor">¢</text>;
    case 'time-custom':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">x/y</text>;
    case 'bar-single':
      return <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="1.6" />;
    case 'bar-double':
      return (
        <>
          <line x1="10" y1="5" x2="10" y2="19" stroke="currentColor" strokeWidth="1.5" />
          <line x1="14" y1="5" x2="14" y2="19" stroke="currentColor" strokeWidth="1.5" />
        </>
      );
    case 'bar-final':
      return (
        <>
          <line x1="9.5" y1="5" x2="9.5" y2="19" stroke="currentColor" strokeWidth="1.3" />
          <line x1="14" y1="5" x2="14" y2="19" stroke="currentColor" strokeWidth="3.2" />
        </>
      );
    case 'bar-repeat-start':
      return (
        <>
          <line x1="7" y1="5" x2="7" y2="19" stroke="currentColor" strokeWidth="2.8" />
          <line x1="11" y1="5" x2="11" y2="19" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="15" cy="9.5" r="1.4" fill="currentColor" />
          <circle cx="15" cy="14.5" r="1.4" fill="currentColor" />
        </>
      );
    case 'bar-repeat-end':
      return (
        <>
          <circle cx="9" cy="9.5" r="1.4" fill="currentColor" />
          <circle cx="9" cy="14.5" r="1.4" fill="currentColor" />
          <line x1="13" y1="5" x2="13" y2="19" stroke="currentColor" strokeWidth="1.2" />
          <line x1="17" y1="5" x2="17" y2="19" stroke="currentColor" strokeWidth="2.8" />
        </>
      );
    case 'repeat-both':
      return (
        <>
          <circle cx="6.5" cy="9.5" r="1.2" fill="currentColor" />
          <circle cx="6.5" cy="14.5" r="1.2" fill="currentColor" />
          <line x1="10" y1="5" x2="10" y2="19" stroke="currentColor" strokeWidth="1.2" />
          <line x1="12.5" y1="5" x2="12.5" y2="19" stroke="currentColor" strokeWidth="2.4" />
          <line x1="15" y1="5" x2="15" y2="19" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="18" cy="9.5" r="1.2" fill="currentColor" />
          <circle cx="18" cy="14.5" r="1.2" fill="currentColor" />
        </>
      );
    case 'bar-dashed':
      return <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.5" />;
    case 'volta-1':
    case 'volta-2':
      return (
        <>
          <path d="M5 17 V7 H19" stroke="currentColor" strokeWidth="1.5" />
          <text x="9.5" y="16" fontSize="9.5" fontWeight="700" fill="currentColor">{name === 'volta-1' ? '1.' : '2.'}</text>
        </>
      );
    case 'segno':
      return <text x="12" y="16.5" textAnchor="middle" fontSize="14" fontWeight="600" fill="currentColor">𝄋</text>;
    case 'coda':
      return <text x="12" y="16.5" textAnchor="middle" fontSize="14" fontWeight="600" fill="currentColor">𝄌</text>;
    case 'text-dc':
    case 'text-ds':
    case 'text-fine': {
      const lbl = name === 'text-dc' ? 'D.C.' : name === 'text-ds' ? 'D.S.' : 'Fine';
      return <text x="12" y="15" textAnchor="middle" fontSize="8.5" fontWeight="700" fontStyle="italic" fill="currentColor">{lbl}</text>;
    }
    case 'dyn-ppp':
    case 'dyn-pp':
    case 'dyn-p':
    case 'dyn-mp':
    case 'dyn-mf':
    case 'dyn-f':
    case 'dyn-ff':
    case 'dyn-fff': {
      const txt = name.replace('dyn-', '');
      return <text x="12" y="15.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fontStyle="italic" fontFamily="serif" fill="currentColor">{txt}</text>;
    }
    case 'dyn-cresc':
      return <path d="M5 12 L19 8 M5 12 L19 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />;
    case 'dyn-dim':
      return <path d="M5 8 L19 12 M5 16 L19 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />;
    case 'dyn-hairpin':
      return <path d="M4 12 L12 8.5 M4 12 L12 15.5 M13 9 L20 12 L13 15" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />;
    case 'tempo-bpm':
    case 'tempo-metronome':
      return (
        <>
          <ellipse cx="7.5" cy="16" rx="2.6" ry="1.8" transform="rotate(-18 7.5 16)" fill="currentColor" />
          <line x1="9.8" y1="15.5" x2="9.8" y2="7" stroke="currentColor" strokeWidth="1.5" />
          <text x="16.5" y="15.5" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor">=72</text>
        </>
      );
    case 'tempo-text':
    case 'tempo-gradual':
    case 'tempo-reset':
      return <text x="12" y="15" textAnchor="middle" fontSize="8.5" fontWeight="600" fontStyle="italic" fill="currentColor">{name === 'tempo-reset' ? 'a t.' : 'bpm'}</text>;
    case 'art-staccato':
      return (
        <>
          <circle cx="12" cy="7" r="1.8" fill="currentColor" />
          <ellipse cx="12" cy="15.5" rx="3.8" ry="2.5" transform="rotate(-18 12 15.5)" fill="currentColor" />
        </>
      );
    case 'art-staccatissimo':
      return (
        <>
          <path d="M10.5 5 L13.5 5 L12 10.5 Z" fill="currentColor" />
          <ellipse cx="12" cy="16" rx="3.8" ry="2.5" transform="rotate(-18 12 16)" fill="currentColor" />
        </>
      );
    case 'art-tenuto':
      return (
        <>
          <line x1="8" y1="8" x2="16" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="12" cy="15.5" rx="3.8" ry="2.5" transform="rotate(-18 12 15.5)" fill="currentColor" />
        </>
      );
    case 'art-accent':
      return (
        <>
          <path d="M7.5 6 L16.5 8.5 L7.5 11" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="12" cy="16.5" rx="3.8" ry="2.5" transform="rotate(-18 12 16.5)" fill="currentColor" />
        </>
      );
    case 'art-marcato':
      return (
        <>
          <path d="M8.5 10.5 L12 4.5 L15.5 10.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="12" cy="16.5" rx="3.8" ry="2.5" transform="rotate(-18 12 16.5)" fill="currentColor" />
        </>
      );
    case 'art-fermata':
      return (
        <>
          <path d="M5.5 15 C5.5 9.5, 18.5 9.5, 18.5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="14" r="1.7" fill="currentColor" />
        </>
      );
    case 'orn-trill':
      return <text x="12" y="16" textAnchor="middle" fontSize="13" fontWeight="700" fontStyle="italic" fontFamily="serif" fill="currentColor">tr</text>;
    case 'orn-mordent':
      return <path d="M5 13 L8 9 L11 13 L14 9 L17 13 L19.5 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />;
    case 'orn-turn':
      return <path d="M5 13 C7 8, 10 8, 12 12 C14 16, 17 16, 19 11" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />;
    case 'orn-arpeggio':
      return <path d="M12 4.5 C9.5 6.5, 14.5 8.5, 12 10.5 C9.5 12.5, 14.5 14.5, 12 16.5 C9.5 18, 13.5 19.5, 12 20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />;
    case 'orn-glissando':
      return <line x1="5" y1="17" x2="19" y2="7" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 2" strokeLinecap="round" />;
    case 'orn-tremolo':
      return (
        <>
          <line x1="7" y1="9" x2="17" y2="6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="7" y1="13" x2="17" y2="10.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="7" y1="17" x2="17" y2="14.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'txt-lyrics':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="9.5" fontStyle="italic" fill="currentColor">la</text>;
    case 'txt-chord':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">Am7</text>;
    case 'txt-rehearsal':
      return (
        <>
          <rect x="6" y="5.5" width="12" height="13" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <text x="12" y="15.2" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">A</text>
        </>
      );
    case 'txt-expression':
      return <text x="12" y="15" textAnchor="middle" fontSize="8.5" fontStyle="italic" fontFamily="serif" fill="currentColor">espr.</text>;
    case 'txt-staff':
      return <text x="12" y="15" textAnchor="middle" fontSize="9" fontWeight="600" fill="currentColor">Stf</text>;
    case 'txt-system':
      return <text x="12" y="15" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">Sys</text>;
    case 'txt-fingering':
      return <text x="12" y="16" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">1–5</text>;
    case 'txt-roman':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="9.5" fontWeight="600" fontFamily="serif" fill="currentColor">IV</text>;
    case 'txt-rh':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">R.H.</text>;
    case 'txt-lh':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">L.H.</text>;
    case 'ped-start':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="10" fontWeight="700" fontStyle="italic" fontFamily="serif" fill="currentColor">Ped.</text>;
    case 'ped-stop':
      return <text x="12" y="18" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">*</text>;
    case 'ped-una':
      return <text x="12" y="15" textAnchor="middle" fontSize="8" fontWeight="600" fontStyle="italic" fontFamily="serif" fill="currentColor">u.c.</text>;
    case 'ped-tre':
      return <text x="12" y="15" textAnchor="middle" fontSize="8" fontWeight="600" fontStyle="italic" fontFamily="serif" fill="currentColor">t.c.</text>;
    case 'ottava-8va':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="10" fontWeight="700" fontStyle="italic" fill="currentColor">8va</text>;
    case 'ottava-8vb':
      return <text x="12" y="15.5" textAnchor="middle" fontSize="10" fontWeight="700" fontStyle="italic" fill="currentColor">8vb</text>;
    case 'ottava-15ma':
      return <text x="12" y="15" textAnchor="middle" fontSize="8.5" fontWeight="700" fontStyle="italic" fill="currentColor">15ma</text>;
    case 'ottava-15mb':
      return <text x="12" y="15" textAnchor="middle" fontSize="8.5" fontWeight="700" fontStyle="italic" fill="currentColor">15mb</text>;
    case 'ottava-loco':
      return <text x="12" y="15" textAnchor="middle" fontSize="8.5" fontWeight="600" fontStyle="italic" fill="currentColor">loco</text>;
    default:
      return (
        <>
          <line x1="5" y1="8" x2="19" y2="8" stroke="currentColor" strokeWidth="1.4" />
          <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="1.4" />
          <line x1="5" y1="16" x2="19" y2="16" stroke="currentColor" strokeWidth="1.4" />
        </>
      );
  }
}

export default NotationGlyph;
