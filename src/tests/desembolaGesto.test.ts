import test from 'node:test';
import assert from 'node:assert/strict';
import { arrastarPara, arrastarTrecho, tocarEm, vizinhas } from '../components/desembola/gesto';

const board = 'ABCDEFGHIJKLMNOP'.split('');
const casas = board.map((_, i) => ({ x: (i % 4) * 80 + 40, y: Math.floor(i / 4) * 80 + 40, lado: 74 }));
const arrasta = (pontos: Array<[number, number]>, b: (string | null)[] = board) => {
  let path = [pontos[0][1] >= 0 ? Math.floor(pontos[0][1] / 80) * 4 + Math.floor(pontos[0][0] / 80) : 0];
  for (let i = 1; i < pontos.length; i++) {
    path = arrastarTrecho({ x: pontos[i - 1][0], y: pontos[i - 1][1] }, { x: pontos[i][0], y: pontos[i][1] }, casas, path, b, 4);
  }
  return path;
};

test('diagonal rápida não esbarra nas vizinhas retas, mesmo com o dedo torto', () => {
  assert.deepEqual(arrasta([[40, 40], [280, 280]]), [0, 5, 10, 15]);
  assert.deepEqual(arrasta([[52, 34], [130, 108], [196, 206]]), [0, 5, 10]);
  assert.deepEqual(arrasta([[280, 40], [40, 280]]), [3, 6, 9, 12]);
});

test('voltar para a letra anterior desfaz; casa usada e casa vazia ficam fora', () => {
  assert.deepEqual(arrasta([[40, 40], [200, 40], [120, 40]]), [0, 1]);
  assert.deepEqual(arrastarPara([0, 1, 5], 0, board, 4), [0, 1, 5]);
  assert.deepEqual(arrasta([[40, 40], [200, 40]], board.map((c, i) => (i === 1 ? null : c))), [0]);
});

test('a ponta da linha não é vizinha do começo da linha seguinte', () => {
  assert.equal(vizinhas(3, 4, 4), false);
  assert.equal(vizinhas(3, 6, 4), true);
});

test('tocar soma, encurta, tira a última e recomeça longe', () => {
  assert.deepEqual(tocarEm([], 0, board, 4), [0]);
  assert.deepEqual(tocarEm([0], 5, board, 4), [0, 5]);
  assert.deepEqual(tocarEm([0, 5, 6], 5, board, 4), [0, 5]);
  assert.deepEqual(tocarEm([0, 5], 5, board, 4), [0]);
  assert.deepEqual(tocarEm([0, 5], 15, board, 4), [15]);
});
