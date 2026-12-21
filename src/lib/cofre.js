// Cofre local (ESP-13/LGPD): cifra em repouso do estado salvo no
// navegador, no mesmo padrão provado em agenda-simples e
// simples-hibrido. AES-GCM 256 com chave gerada no aparelho, não
// extraível, guardada no IndexedDB; o localStorage guarda só o texto
// cifrado. Protege contra leitura casual do perfil ou de backup; não
// substitui a segurança do aparelho desbloqueado (quem roda código na
// página lê o estado em memória). Sem WebCrypto ou IndexedDB, nada é
// gravado em claro: a sessão segue só em memória (fail-closed).
const codificador = new TextEncoder();
const decodificador = new TextDecoder();

function paraB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

function deB64(s) {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function ehCifrado(bruto) {
  try {
    const o = JSON.parse(bruto);
    return Boolean(o) && o.__cofre === 1 && typeof o.iv === 'string' && typeof o.ct === 'string';
  } catch { return false; }
}

export async function cifrarComChave(chave, texto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, codificador.encode(texto));
  return JSON.stringify({ __cofre: 1, iv: paraB64(iv), ct: paraB64(ct) });
}

export async function decifrarComChave(chave, bruto) {
  const o = JSON.parse(bruto);
  const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(o.iv) }, chave, deB64(o.ct));
  return decodificador.decode(claro);
}

function abrirBanco(dbNome) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbNome, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('chaves');
    req.onerror = () => reject(req.error ?? new Error('IndexedDB falhou'));
    req.onsuccess = () => resolve(req.result);
  });
}

function operacaoChave(db, modo, acao) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('chaves', modo);
    const pedido = acao(tx.objectStore('chaves'));
    tx.oncomplete = () => resolve(pedido?.result ?? null);
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB falhou'));
  });
}

async function chaveDoAparelho(dbNome) {
  if (typeof indexedDB === 'undefined' || !globalThis.crypto?.subtle) {
    throw new Error('WebCrypto/IndexedDB indisponível');
  }
  const db = await abrirBanco(dbNome);
  const existente = await operacaoChave(db, 'readonly', (store) => store.get('principal'));
  if (existente) return existente;
  // Gerar a chave fora de transação aberta: aguardar o WebCrypto com a
  // transação aberta a deixava inativa e o put reprovava de forma
  // intermitente (regressão provada em simples-hibrido, 19/12/2026).
  const chave = await globalThis.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await operacaoChave(db, 'readwrite', (store) => store.put(chave, 'principal'));
  return chave;
}

export async function cifrarTexto(texto, dbNome) {
  try {
    return await cifrarComChave(await chaveDoAparelho(dbNome), texto);
  } catch { return null; }
}

export async function decifrarTexto(bruto, dbNome) {
  if (!ehCifrado(bruto)) return null;
  try {
    return await decifrarComChave(await chaveDoAparelho(dbNome), bruto);
  } catch { return null; }
}

// Grava só cifrado. Retorna false sem gravar nada quando o cofre está
// indisponível: estado em claro nunca volta ao localStorage.
export async function gravarTextoPersistido(chaveLocal, dbNome, texto) {
  const cifrado = await cifrarTexto(texto, dbNome);
  if (!cifrado) return false;
  try {
    localStorage.setItem(chaveLocal, cifrado);
    return true;
  } catch { return false; }
}

// Lê o estado persistido. Dado legado em claro volta com legado=true
// para o chamador migrar regravando cifrado na mesma carga.
export async function lerTextoPersistido(chaveLocal, dbNome) {
  let bruto = null;
  try {
    bruto = localStorage.getItem(chaveLocal);
  } catch { return null; }
  if (!bruto) return null;
  if (!ehCifrado(bruto)) return { texto: bruto, legado: true };
  const texto = await decifrarTexto(bruto, dbNome);
  return texto === null ? null : { texto, legado: false };
}

// Apagar de verdade: remove o texto cifrado e a chave do aparelho, de
// modo que cópia antiga do cifrado não decifra mais.
export async function apagarEstadoPersistido(chaveLocal, dbNome) {
  try {
    localStorage.removeItem(chaveLocal);
  } catch { /* segue para apagar a chave */ }
  try {
    if (typeof indexedDB === 'undefined') return false;
    const db = await abrirBanco(dbNome);
    await operacaoChave(db, 'readwrite', (store) => store.delete('principal'));
    return true;
  } catch { return false; }
}

// Persistência do estado da interface sobre o cofre: carga decifra e
// migra o legado em claro na mesma passada, salvamentos são
// serializados (retrato antigo nunca sobrescreve o novo) e nada grava
// antes da carga terminar. aplicar(texto) valida e aplica o estado
// lido, devolvendo true só quando ele foi aproveitado.
export function criarPersistenciaEstado({ chaveLocal, dbNome, serializar, aplicar }) {
  let pronta = false;
  /** @type {Promise<unknown>} */
  let fila = Promise.resolve();
  return {
    async carregar() {
      const lido = await lerTextoPersistido(chaveLocal, dbNome);
      if (lido) {
        try {
          if (aplicar(lido.texto) && lido.legado) {
            const migrou = await gravarTextoPersistido(chaveLocal, dbNome, serializar());
            if (!migrou) {
              try { localStorage.removeItem(chaveLocal); } catch { /* sessão segue em memória */ }
            }
          }
        } catch { /* estado salvo ilegível: segue com o estado inicial */ }
      }
      pronta = true;
    },
    salvar() {
      if (!pronta) return;
      const retrato = serializar();
      fila = fila.then(() => gravarTextoPersistido(chaveLocal, dbNome, retrato));
    },
    apagar() {
      fila = fila.then(() => apagarEstadoPersistido(chaveLocal, dbNome));
      return fila;
    },
  };
}
