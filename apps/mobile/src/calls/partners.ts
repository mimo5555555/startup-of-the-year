// Who the learner can video-call (AI calls): the friends of the city being learned, once their chapter is open, and a host who leads the
// interviews (and chats too). The friends are the game's own characters; the host is the calls' own, one per city.
import type { AvatarSpec, Character } from '@lw/content';
import type { CallPartner } from '../../../../api/_lib/callcore';
import { characterById } from '../content';
import { PACK } from '../game/pack';
import { TARGET, type Target } from '../target';

export interface PartnerView {
  id: string;
  name: { en: string; ar: string };
  job: { en: string; ar: string };
  avatar: AvatarSpec;
  voice: 'f' | 'm';
  role: CallPartner['role'];
  /** what the server is told about them (English, as the characters' data is) */
  persona: CallPartner;
}

interface HostDef {
  name: { en: string; ar: string };
  age: number;
  voice: 'f' | 'm';
  avatar: AvatarSpec;
}

/** the host of each city: interviews for a job, a room, a course or a podcast, and a chat on any subject */
export const HOSTS: Record<Target, HostDef> = {
  ja: { name: { en: 'Mori Emi', ar: 'موري إيمي' }, age: 41, voice: 'f', avatar: { skin: '#f3d9c4', hair: { style: 'bob', color: '#2a1f1a' }, top: '#3d5a80', bottom: '#2b2d42', shoes: '#222', accent: '#ee6c4d', accessories: ['glasses'] } },
  de: { name: { en: 'Katrin Vogel', ar: 'كاترين فوغل' }, age: 44, voice: 'f', avatar: { skin: '#f2d4bf', hair: { style: 'short', color: '#b08a5a' }, top: '#2a9d8f', bottom: '#264653', shoes: '#222', accent: '#e9c46a', accessories: [] } },
  nl: { name: { en: 'Pieter Smit', ar: 'بيتر سميت' }, age: 46, voice: 'm', avatar: { skin: '#f0cfb6', hair: { style: 'short', color: '#c9a66b' }, top: '#1d3557', bottom: '#2b2d42', shoes: '#222', accent: '#f77f00', accessories: ['glasses'] } },
  es: { name: { en: 'Elena Ruiz', ar: 'إيلينا رويث' }, age: 42, voice: 'f', avatar: { skin: '#e8c3a0', hair: { style: 'long', color: '#3b2418' }, top: '#9d0208', bottom: '#2b2d42', shoes: '#222', accent: '#ffba08', accessories: [] } },
  ru: { name: { en: 'Ирина Павлова', ar: 'إيرينا بافلوفا' }, age: 45, voice: 'f', avatar: { skin: '#f2d6c2', hair: { style: 'bun', color: '#6b4a33' }, top: '#5a189a', bottom: '#2b2d42', shoes: '#222', accent: '#e0aaff', accessories: [] } },
};

const CITY: Record<Target, string> = { ja: 'Tokyo', de: 'Berlin', nl: 'Amsterdam', es: 'Madrid', ru: 'Moscow' };

export const HOST_ID = 'call_host';

function host(t: Target): PartnerView {
  const h = HOSTS[t];
  return {
    id: HOST_ID,
    name: h.name,
    job: { en: 'Interviewer and podcast host', ar: 'مُحاوِرة ومقدّمة بودكاست' },
    avatar: h.avatar,
    voice: h.voice,
    role: 'host',
    persona: {
      name: h.name.en,
      role: 'host',
      age: h.age,
      job: `interviewer and host of a podcast for newcomers to ${CITY[t]}`,
      bio: `Has interviewed hundreds of people for jobs, rooms and courses in ${CITY[t]}, and hosts a podcast about people who move there. Professional, kind and encouraging; asks clear questions and listens.`,
      personality: 'Warm, clear, encouraging',
      gender: h.voice,
    },
  };
}

function friend(c: Character): PartnerView {
  const voice = c.speaking.voice === 'm' ? 'm' : 'f';
  return {
    id: c.id,
    name: { en: c.name.en, ar: c.name.ar },
    job: { en: c.job.en, ar: c.job.ar },
    avatar: c.avatar,
    voice,
    role: 'friend',
    persona: { name: c.name.en, role: 'friend', ...(c.age >= 16 ? { age: c.age } : {}), job: c.job.en.slice(0, 120), bio: c.bio.en.slice(0, 320), personality: c.personality.en.slice(0, 120), gender: voice },
  };
}

/** The partners open at this chapter: the city's friends whose chapter has come, then the host. */
export function callPartners(chapter: number, t: Target = TARGET): PartnerView[] {
  const friends = PACK.friends
    .filter((f) => f.unlockChapter <= Math.max(1, chapter))
    .map((f) => characterById(f.id))
    .filter((c): c is Character => !!c)
    .map(friend);
  return [...friends, host(t)];
}
