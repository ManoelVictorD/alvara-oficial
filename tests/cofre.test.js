import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apagarEstadoPersistido, cifrarComChave, cifrarTexto, decifrarComChave,
  criarPersistenciaEstado, decifrarTexto, ehCifrado, gravarTextoPersistido,
  lerTextoPersistido,
} from '../src/lib/cofre.js';
import { estadoDemo, exportarTenant } from '../src/lib/alvara.js';

// IndexedDB falso mínimo: guarda a CryptoKey por referência, como o
// navegador guarda o objeto não extraível. Sem dependência nova.
function instalarIndexedDBFalso(opcoes = {}) {
  const bancos = new Map();
  function transacao(banco) {
    const tx = { error: null, oncomplete: null, onerror: null };
    const concluir = () => setTimeout(() => tx.oncomplete?.(), 0);
    tx.objectStore = () => ({
      get(chave) {
        const pedido = { result: banco.dados.get(chave) ?? null };
        concluir();
        return pedido;
      },
      put(valor, chave) {
        const pedido = { result: undefined };
        if (opcoes.erroTransacao) {
          setTimeout(() => { tx.error = new Error('transação falhou'); tx.onerror?.(); }, 0);
        } else {
          banco.dados.set(chave, valor);
          concluir();
        }
        return pedido;
      },
      delete(chave) {
        const pedido = { result: undefined };
        banco.dados.delete(chave);
        concluir();
        return pedido;
      },
    });
    return tx;
  }
  const falso = {
    open(nome) {
      const req = { result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
      setTimeout(() => {
        if (opcoes.erroAbrir) {
          req.error = new Error('abrir falhou');
          req.onerror?.();
          return;
        }
        let banco = bancos.get(nome);
        const novo = !banco;
        if (novo) {
          banco = { dados: new Map(), createObjectStore() {}, transaction() { return transacao(banco); } };
          bancos.set(nome, banco);
        }
        req.result = banco;
        if (novo) req.onupgradeneeded?.();
        req.onsuccess?.();
      }, 0);
      return req;
    },
  };
  vi.stubGlobal('indexedDB', falso);
  return bancos;
}

function instalarLocalStorageFalso(inicial = {}) {
  const store = new Map(Object.entries(inicial));
  vi.stubGlobal('localStorage', {
    getItem: (chave) => store.get(chave) ?? null,
    setItem: (chave, valor) => store.set(chave, valor),
    removeItem: (chave) => store.delete(chave),
  });
  return store;
}

const CHAVE = 'estado-teste-v1';
const BANCO = 'cofre-teste';
const SEGREDO = '{"nome":"Empresa Secreta de Teste"}';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cofre local ESP-13 (AES-GCM, chave no IndexedDB)', () => {
  it('cifra e decifra com chave; texto claro não vaza no salvo', async () => {
    const chave = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const salvo = await cifrarComChave(chave, SEGREDO);
    expect(ehCifrado(salvo)).toBe(true);
    expect(salvo).not.toContain('Empresa Secreta');
    expect(await decifrarComChave(chave, salvo)).toBe(SEGREDO);
    // Texto longo exercita a conversão em blocos.
    const longo = 'x'.repeat(40_000);
    expect(await decifrarComChave(chave, await cifrarComChave(chave, longo))).toBe(longo);
  });

  it('ehCifrado recusa claro, JSON inválido e formas erradas', () => {
    expect(ehCifrado(SEGREDO)).toBe(false);
    expect(ehCifrado('não é json')).toBe(false);
    expect(ehCifrado('null')).toBe(false);
    expect(ehCifrado('{"__cofre":2,"iv":"a","ct":"b"}')).toBe(false);
    expect(ehCifrado('{"__cofre":1,"iv":1,"ct":"b"}')).toBe(false);
    expect(ehCifrado('{"__cofre":1,"iv":"a"}')).toBe(false);
  });

  it('grava só cifrado, relê igual e reusa a chave do aparelho', async () => {
    instalarIndexedDBFalso();
    const store = instalarLocalStorageFalso();
    expect(await gravarTextoPersistido(CHAVE, BANCO, SEGREDO)).toBe(true);
    const salvo = store.get(CHAVE);
    expect(ehCifrado(salvo)).toBe(true);
    expect(salvo).not.toContain('Empresa Secreta');
    expect(await lerTextoPersistido(CHAVE, BANCO)).toEqual({ texto: SEGREDO, legado: false });
    expect(await gravarTextoPersistido(CHAVE, BANCO, '{"nome":"Outra"}')).toBe(true);
    expect(await lerTextoPersistido(CHAVE, BANCO)).toEqual({ texto: '{"nome":"Outra"}', legado: false });
    expect(await decifrarTexto(SEGREDO, BANCO)).toBeNull();
  });

  it('migra o legado em claro: lê como legado e regrava cifrado', async () => {
    instalarIndexedDBFalso();
    const store = instalarLocalStorageFalso({ [CHAVE]: SEGREDO });
    const lido = await lerTextoPersistido(CHAVE, BANCO);
    expect(lido).toEqual({ texto: SEGREDO, legado: true });
    expect(await gravarTextoPersistido(CHAVE, BANCO, lido.texto)).toBe(true);
    expect(store.get(CHAVE)).not.toContain('Empresa Secreta');
    expect(ehCifrado(store.get(CHAVE))).toBe(true);
    expect(await lerTextoPersistido(CHAVE, BANCO)).toEqual({ texto: SEGREDO, legado: false });
  });

  it('sem IndexedDB não grava em claro (fail-closed) e não lê cifrado', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const store = instalarLocalStorageFalso();
    expect(await cifrarTexto(SEGREDO, BANCO)).toBeNull();
    expect(await gravarTextoPersistido(CHAVE, BANCO, SEGREDO)).toBe(false);
    expect(store.has(CHAVE)).toBe(false);
    const cifrado = JSON.stringify({ __cofre: 1, iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAA' });
    expect(await decifrarTexto(cifrado, BANCO)).toBeNull();
    store.set(CHAVE, cifrado);
    expect(await lerTextoPersistido(CHAVE, BANCO)).toBeNull();
    expect(await apagarEstadoPersistido(CHAVE, BANCO)).toBe(false);
    expect(store.has(CHAVE)).toBe(false);
  });

  it('erro ao abrir o IndexedDB e erro de transação não gravam em claro', async () => {
    instalarIndexedDBFalso({ erroAbrir: true });
    const store = instalarLocalStorageFalso();
    expect(await gravarTextoPersistido(CHAVE, BANCO, SEGREDO)).toBe(false);
    expect(store.has(CHAVE)).toBe(false);
    expect(await apagarEstadoPersistido(CHAVE, BANCO)).toBe(false);
    instalarIndexedDBFalso({ erroTransacao: true });
    expect(await gravarTextoPersistido(CHAVE, 'cofre-tx-erro', SEGREDO)).toBe(false);
    expect(store.has(CHAVE)).toBe(false);
  });

  it('apagar remove o cifrado e a chave: cópia antiga não decifra mais', async () => {
    instalarIndexedDBFalso();
    const store = instalarLocalStorageFalso();
    expect(await gravarTextoPersistido(CHAVE, BANCO, SEGREDO)).toBe(true);
    const copiaCifrada = store.get(CHAVE);
    expect(await apagarEstadoPersistido(CHAVE, BANCO)).toBe(true);
    expect(store.has(CHAVE)).toBe(false);
    expect(await lerTextoPersistido(CHAVE, BANCO)).toBeNull();
    expect(await decifrarTexto(copiaCifrada, BANCO)).toBeNull();
  });

  it('localStorage indisponível não quebra ler, gravar nem apagar', async () => {
    instalarIndexedDBFalso();
    vi.stubGlobal('localStorage', {
      getItem() { throw new Error('indisponível'); },
      setItem() { throw new Error('indisponível'); },
      removeItem() { throw new Error('indisponível'); },
    });
    expect(await lerTextoPersistido(CHAVE, BANCO)).toBeNull();
    expect(await gravarTextoPersistido(CHAVE, BANCO, SEGREDO)).toBe(false);
    expect(await apagarEstadoPersistido(CHAVE, BANCO)).toBe(true);
  });

  it('sem item salvo, ler devolve null', async () => {
    instalarIndexedDBFalso();
    instalarLocalStorageFalso();
    expect(await lerTextoPersistido(CHAVE, BANCO)).toBeNull();
  });

  it('persistência da interface migra legado, serializa e apaga', async () => {
    instalarIndexedDBFalso();
    const store = instalarLocalStorageFalso({ [CHAVE]: SEGREDO });
    let aplicado = null;
    const persistencia = criarPersistenciaEstado({
      chaveLocal: CHAVE,
      dbNome: BANCO,
      serializar: () => aplicado ?? SEGREDO,
      aplicar: (texto) => { aplicado = texto; return true; },
    });
    persistencia.salvar(); // antes da carga: não grava por cima do legado
    expect(store.get(CHAVE)).toBe(SEGREDO);
    await persistencia.carregar();
    expect(aplicado).toBe(SEGREDO);
    expect(ehCifrado(store.get(CHAVE))).toBe(true);
    expect(store.get(CHAVE)).not.toContain('Empresa Secreta');
    aplicado = '{"nome":"Atualizado"}';
    persistencia.salvar();
    await persistencia.apagar();
    expect(store.has(CHAVE)).toBe(false);
  });

  it('persistência sem cofre apaga o claro lido e estado inválido não migra', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const store = instalarLocalStorageFalso({ [CHAVE]: SEGREDO });
    const semCofre = criarPersistenciaEstado({
      chaveLocal: CHAVE, dbNome: BANCO,
      serializar: () => SEGREDO, aplicar: () => true,
    });
    await semCofre.carregar();
    expect(store.has(CHAVE)).toBe(false);
    store.set(CHAVE, 'lixo');
    const invalido = criarPersistenciaEstado({
      chaveLocal: CHAVE, dbNome: BANCO,
      serializar: () => SEGREDO,
      aplicar: () => { throw new Error('ilegível'); },
    });
    await invalido.carregar();
    expect(store.get(CHAVE)).toBe('lixo');
    const recusado = criarPersistenciaEstado({
      chaveLocal: CHAVE, dbNome: BANCO,
      serializar: () => SEGREDO, aplicar: () => false,
    });
    await recusado.carregar();
    expect(store.get(CHAVE)).toBe('lixo');
  });

  it('exportar continua entregando os dados do tenant em JSON legível', () => {
    const estado = estadoDemo(Date.now());
    const exp = exportarTenant(estado, 'contabilidade-alfa');
    expect(exp.tenant.id).toBe('contabilidade-alfa');
    expect(JSON.parse(JSON.stringify(exp)).empresas.length).toBeGreaterThan(0);
  });
});
