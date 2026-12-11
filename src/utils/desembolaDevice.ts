import nacl from 'tweetnacl';
import { readStored, writeStored } from './desembolaStore';

export interface DeviceKeys {
  publicKey: string;
  secretKey: string;
}

const KEY = 'rdb:desembola:meu-celular';
const encode = (data: Uint8Array) => btoa(String.fromCharCode(...data));

export function newDeviceKeys(): DeviceKeys {
  const keys = nacl.box.keyPair();
  return { publicKey: encode(keys.publicKey), secretKey: encode(keys.secretKey) };
}

/** O segredo deste celular. Fica no aparelho; na sala só circula a chave pública. */
export function deviceKeys(): DeviceKeys {
  const saved = readStored<DeviceKeys>('localStorage', KEY);
  if (saved?.publicKey?.length === 44 && saved.secretKey?.length === 44) return saved;
  const created = newDeviceKeys();
  writeStored('localStorage', KEY, created);
  return readStored<DeviceKeys>('localStorage', KEY) ?? created;
}
