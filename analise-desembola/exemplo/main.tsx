/**
 * Telas do Desembola com DADOS DE EXEMPLO (sala falsa, dicionário de brinquedo, sem motor e sem rede).
 * Só existe no servidor de desenvolvimento: npm run dev e /analise-desembola/exemplo/index.html
 *   ?tela=tv|cel  &fase=preparo|rodada|julgamento|explique|juiz|revelacao  &modo=festa|diario|sobrevivencia
 *   &tam=4|5|6  &n=2..8  &conexao=host|multi  &golpe=giro|gelo|neblina|tinta  &seg=70
 */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { GameRoom, Player } from '../../src/types/game';
import { desembolaWordFromPath, normalizeDesembolaConfig } from '../../src/types/desembola';
import type { DesembolaMode, DesembolaPrank, DesembolaSize, DesembolaState, SendDesembolaAction } from '../../src/types/desembola';
import { ScreenDesembola } from '../../src/components/host/ScreenDesembola';
import { DesembolaController } from '../../src/components/controller/games/DesembolaController';
import '../../src/index.css';
import '../../src/styles/rdb.css';
import '../../src/styles/rdb-limite.css';

const q = new URLSearchParams(location.search);
const fase = q.get('fase') ?? 'rodada';
const modo = (q.get('modo') ?? 'festa') as DesembolaMode;
const size = Number(q.get('tam') ?? 4) as DesembolaSize;
const seg = Number(q.get('seg') ?? 70);
const golpe = q.get('golpe') as DesembolaPrank | null;

const GRADES: Record<number, string> = {
  4: 'L A T S E R A O P I M A C O L E',
  5: 'L A T S U E R A O M P I M A R C O L E S B A T I DO',
  6: 'L A T S U M E R A O M A P I M A R T C O L E S I B A T I R O QU E I J O S'
};
const board = GRADES[size].split(' ').map((c) => (c === 'DO' ? 'D' : c));
const LISTA = new Set(['LATA', 'LATAS', 'RATO', 'RATOS', 'MAR', 'RIMA', 'PERA', 'TIA', 'AMO', 'RAMO', 'ARMA', 'COLA', 'REMO', 'PIA', 'ELA', 'ERA', 'TARE', 'RAMA', 'AMA', 'RIA', 'TAL', 'MOLA', 'OLA', 'PRIMA', 'LER']);

function acha(word: string): number[] {
  const go = (path: number[], rest: string): number[] | null => {
    if (!rest) return path;
    for (let i = 0; i < board.length; i++) {
      if (!rest.startsWith(board[i]) || !desembolaWordFromPath(board, size, [...path, i])) continue;
      const r = go([...path, i], rest.slice(board[i].length));
      if (r) return r;
    }
    return null;
  };
  return go([], word) ?? [];
}

const players = ['Ana', 'Beto', 'IA Média', 'Maria Eduarda Vasconcelos', 'Davi', 'Edu', 'Fê', 'Guto'].slice(0, Number(q.get('n') ?? 4))
  .map((name, i) => ({ id: `p${i}`, name, score: 0, team: 'A', avatar: '', color: '#17B8B8' }) as unknown as Player);
const ids = players.map((p) => p.id);
const achadas = [...LISTA].filter((w) => acha(w).length);
const quem = (w: number) => ids.filter((_, p) => (w % 3 === 0 ? p < 2 + (w % 2) : p === (w * 5) % ids.length));
const results = ids.map((playerId, p) => {
  const words = achadas.flatMap((word, w) => {
    const by = quem(w);
    return by.includes(playerId) ? [{ word, path: acha(word), unique: by.length === 1, points: (word.length - 2) * (by.length === 1 ? 2 : 1) }] : [];
  });
  return { playerId, words, points: words.reduce((n, w) => n + w.points, 0), stars: p === 0 ? 1 : 0, ...(modo === 'sobrevivencia' ? { survivedMs: 95000 - p * 13700 } : {}) };
});

const now = Date.now();
const startsAt = fase === 'preparo' ? now + 3600 : now - 20000;
const vida = (p: number) => {
  const borda = p % 3 ? 1 : 0;
  return Array.from({ length: 36 }, (_, i) => {
    const x = i % 6, y = Math.floor(i / 6);
    return x >= borda && x < 5 && y >= 1 && y < 6 - borda ? GRADES[6].split(' ')[i] : null;
  });
};
const alvo = results.find((r) => r.playerId !== 'p0' && r.words.some((w) => w.unique));
const minha = results[0].words.find((w) => w.unique);
const state: DesembolaState = {
  id: `exemplo-${fase}-${modo}-${now}`,
  phase: ['preparo', 'rodada'].includes(fase) ? 'playing' : fase === 'revelacao' ? 'reveal' : 'judging',
  config: normalizeDesembolaConfig({ mode: modo, size, seconds: 90, pranks: !!golpe || q.has('pegas'), challenges: true }),
  round: 1, board, size: size, startsAt, endsAt: ['preparo', 'rodada'].includes(fase) ? Math.max(now, startsAt) + seg * 1000 : now - 1000,
  playerIds: ids,
  participants: Object.fromEntries(ids.map((id, p) => [id, {
    count: fase === 'preparo' ? 0 : (p * 5 + 3) % 12, challengesLeft: 1, pranksLeft: 2,
    ...(modo === 'sobrevivencia' ? { survival: { board: vida(p), expiresAt: Math.max(now, startsAt) + (p === 2 ? -1000 : (48 - p * 13) * 1000), ...(p === 2 ? { survivedMs: 64000 } : {}) } } : {})
  }])),
  results: ['preparo', 'rodada'].includes(fase) ? undefined : results,
  challenges: fase === 'juiz' && alvo ? [{ id: 'c1', challengerId: 'p0', targetId: alvo.playerId, word: alvo.words.find((w) => w.unique)!.word }]
    : fase === 'explique' && minha ? [{ id: 'c1', challengerId: 'p1', targetId: 'p0', word: minha.word }] : [],
  effects: golpe ? [{ kind: golpe, targetId: 'p0', endsAt: now + 60000 }] : []
};

function Exemplo() {
  const [room, setRoom] = useState(() => ({ roomId: 'EXEMPLO', activeGame: 'desembola', screen: 'playing', connectionMode: q.get('conexao') ?? 'host', players, roundNumber: 1, desembola: state }) as unknown as GameRoom);
  const [ok] = useState(() => new Set<string>());
  const send: SendDesembolaAction = async (a) => {
    await new Promise((r) => setTimeout(r, 120));
    (window as unknown as { enviados: unknown[] }).enviados = [...((window as unknown as { enviados?: unknown[] }).enviados ?? []), a];
    if (a.type !== 'word') return { ok: true };
    const word = desembolaWordFromPath(board, size, a.path);
    if (!word) return { ok: false, reason: 'path' };
    if (word.length < 3) return { ok: false, reason: 'short' };
    if (ok.has(word)) return { ok: false, reason: 'duplicate' };
    if (!LISTA.has(word)) return { ok: false, reason: 'dictionary' };
    ok.add(word);
    setRoom((r) => ({ ...r }));
    return { ok: true, word };
  };
  return q.get('tela') === 'cel'
    ? <><div style={{ height: 61, boxSizing: 'border-box', padding: '20px 10px', background: '#090b14', borderBottom: '1px solid #8c1233', fontSize: 12, color: '#7fd' }}>DADOS DE EXEMPLO</div><DesembolaController room={room} player={players[0]} send={send} onLeave={room.connectionMode === 'multi' ? () => {} : undefined} /></>
    : <div style={{ height: '100dvh', padding: '52px 22px 18px', background: '#0a0b1e', boxSizing: 'border-box' }}><ScreenDesembola room={room} send={send} /></div>;
}
createRoot(document.getElementById('root')!).render(<Exemplo />);
