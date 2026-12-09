// Avisos (ADR 046) contra o Supabase LOCAL: a fila, o silêncio das 22h às 8h no fuso do Laço, os
// acontecimentos que avisam, as preferências e o envio (chamado com p_enviar = false: sem rede).
// Rodar a partir da raiz (com `supabase start` e as migrações aplicadas):
//   node supabase/tests/avisos.mjs

import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../app/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const saida = execSync('npx --yes supabase@2.119.0 status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const status = {};
for (const linha of saida.split('\n')) {
  const m = linha.trim().match(/^([A-Z_]+)="?(.*?)"?$/);
  if (m) status[m[1]] = m[2];
}
if (!status.API_URL?.startsWith('http://127.0.0.1') && !status.API_URL?.startsWith('http://localhost')) {
  console.error('Abortado: a URL não é do Supabase local.');
  process.exit(2);
}

let falhas = 0;
const confere = (nome, ok, detalhe = '') => {
  if (!ok) falhas++;
  console.log(ok ? 'ok   ' : 'FALHA', nome, ok ? '' : detalhe);
};
const memoria = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const aparelho = () =>
  createClient(status.API_URL, status.PUBLISHABLE_KEY, {
    auth: { storage: memoria(), persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
  });
const servidor = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const sufixo = Date.now().toString(36);
const j = (r) => JSON.stringify(r.data ?? r.error);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
async function pessoa(nome) {
  const c = aparelho();
  const r = await c.auth.signUp({ email: `${nome}-${sufixo}@exemplo.test`, password: 'senha-forte-1' });
  if (r.error) throw new Error(`cadastro de ${nome}: ${r.error.message}`);
  return c;
}

const ana = await pessoa('ana');
const bia = await pessoa('bia');
await ana.rpc('criar_laco', { p_nome: 'Ana', p_nome_companheiro: 'Bia', p_palavra: `avisos ${sufixo}`, p_fuso: 'America/Sao_Paulo' });
await bia.rpc('vincular_laco', { p_palavra: `avisos ${sufixo}` });
const perfilAna = (await ana.rpc('meu_perfil')).data;
const lacoId = perfilAna.laco_id;
const anaId = perfilAna.membro_id;
const biaId = (await bia.rpc('meu_perfil')).data.membro_id;
const avisosDe = async (chave) => (await servidor.from('avisos').select('*').like('chave', chave)).data ?? [];

// --- Silêncio das 22h às 8h ------------------------------------------------------------------------
const horario = async (quando) => (await servidor.rpc('interno_horario_de_aviso', { p_laco: lacoId, p_quando: quando })).data;
confere('23h30 espera até as 8h do dia seguinte', new Date(await horario('2026-12-08T23:30:00-03:00')).toISOString() === '2026-12-09T11:00:00.000Z');
confere('3h espera até as 8h do mesmo dia', new Date(await horario('2026-12-09T03:00:00-03:00')).toISOString() === '2026-12-09T11:00:00.000Z');
confere('15h sai na hora', new Date(await horario('2026-12-09T15:00:00-03:00')).toISOString() === '2026-12-09T18:00:00.000Z');
confere('21h59 ainda sai', new Date(await horario('2026-12-09T21:59:00-03:00')).toISOString() === '2026-12-10T00:59:00.000Z');

// --- Aparelhos ----------------------------------------------------------------------------------------
let r = await ana.rpc('registrar_dispositivo', { p_token: `ExponentPushToken[ana-${sufixo}]` });
confere('Ana registra o celular', !r.error, j(r));
r = await bia.rpc('registrar_dispositivo', { p_token: `ExponentPushToken[bia-${sufixo}]` });
confere('Bia registra o celular', !r.error, j(r));
r = await ana.rpc('registrar_dispositivo', { p_token: 'qualquer-coisa' });
confere('token que não é do Expo é recusado', Boolean(r.error), j(r));
r = await ana.from('dispositivos').select('token');
confere('ninguém lê os aparelhos direto', (r.data ?? []).length === 0, j(r));
r = await ana.from('avisos').select('id');
confere('ninguém lê a fila direto', (r.data ?? []).length === 0, j(r));

// --- Amanhã começa -----------------------------------------------------------------------------------
const serra = (
  await ana.from('experiencias').insert({ titulo: 'Serra', referencia_precisao: 'data', referencia_inicio: '2026-12-11' }).select('id')
).data[0];
await ana.rpc('mudar_estado', { p_experiencia: serra.id, p_estado: 'planejamento' });
r = await servidor.rpc('gerar_avisos_de_vespera', { p_agora: '2026-12-10T15:00:00-03:00' });
let lista = await avisosDe(`vespera:${serra.id}:%`);
confere('na véspera, um aviso para cada um', lista.length === 2, j({ data: lista }));
confere('às 19h do dia anterior', lista.every((a) => new Date(a.enviar_em).toISOString() === '2026-12-10T22:00:00.000Z'), j({ data: lista }));
await servidor.rpc('gerar_avisos_de_vespera', { p_agora: '2026-12-10T16:00:00-03:00' });
confere('rodar de novo não duplica', (await avisosDe(`vespera:${serra.id}:%`)).length === 2);
r = await servidor.rpc('gerar_avisos_de_vespera', { p_agora: '2026-12-08T15:00:00-03:00' });
confere('fora da véspera, nada', r.data === 0, j(r));

// --- Começou ------------------------------------------------------------------------------------------
await ana.rpc('mudar_estado', { p_experiencia: serra.id, p_estado: 'vivendo' });
lista = await avisosDe(`comeco:${serra.id}:%`);
confere('começou: um aviso para cada um', lista.length === 2 && new Set(lista.map((a) => a.membro_id)).size === 2, j({ data: lista }));

// --- Fotos: só para a outra pessoa, um por dia ---------------------------------------------------------
async function foto(cliente, exp, nome) {
  const caminho = `${lacoId}/${exp.id}/${nome}`;
  await cliente.storage.from('experiencias').upload(caminho, JPEG, { contentType: 'image/jpeg' });
  return (await cliente.from('registros').insert({ experiencia_id: exp.id, caminho }).select('id')).data?.[0];
}
await foto(bia, serra, `f1-${sufixo}.jpg`);
await foto(bia, serra, `f2-${sufixo}.jpg`);
lista = await avisosDe(`fotos:${serra.id}:%`);
confere('Bia guarda duas fotos: um aviso só, para Ana', lista.length === 1 && lista[0].membro_id === anaId, j({ data: lista }));
confere('o aviso diz quem guardou', lista[0]?.corpo === 'Bia guardou fotos novas.' && lista[0]?.titulo === 'Serra', j({ data: lista }));

// --- Convite à impressão e a regra de privacidade ---------------------------------------------------
r = await ana.rpc('finalizar_experiencia', { p_experiencia: serra.id });
confere('finaliza', !r.error && r.data?.ok, j(r));
lista = await avisosDe(`convite:${serra.id}:%`);
confere('ao virar memória, um convite para cada um', lista.length === 2, j({ data: lista }));
confere('no dia seguinte, às 10h', lista.every((a) => new Date(a.enviar_em).getUTCHours() === 13), j({ data: lista }));

await ana.rpc('salvar_minha_impressao', { p_experiencia: serra.id, p_texto: 'Que frio bom.' });
lista = await avisosDe(`impressao:${serra.id}:%`);
confere('Ana escreve primeiro: Bia não fica sabendo (privacidade)', lista.length === 0, j({ data: lista }));
await bia.rpc('salvar_minha_impressao', { p_experiencia: serra.id, p_texto: 'Quero voltar.' });
lista = await avisosDe(`impressao:${serra.id}:%`);
confere('Bia escreve depois: Ana, que já escreveu, é avisada', lista.length === 1 && lista[0].membro_id === anaId, j({ data: lista }));
confere('sem o texto da impressão', lista[0] && !lista[0].corpo.includes('voltar'), j({ data: lista }));
await bia.rpc('salvar_minha_impressao', { p_experiencia: serra.id, p_texto: 'Quero muito voltar.' });
confere('editar não avisa de novo', (await avisosDe(`impressao:${serra.id}:%`)).length === 1);

// --- Preferências ---------------------------------------------------------------------------------------
r = await bia.from('membros').update({ avisar_comeco: false }).eq('id', biaId).select('avisar_comeco');
confere('Bia desliga os avisos de começo', r.data?.[0]?.avisar_comeco === false, j(r));
r = await ana.from('membros').update({ avisar_comeco: false }).eq('id', biaId).select('id');
confere('Ana não mexe nas preferências de Bia', (r.data ?? []).length === 0, j(r));
const praia = (await ana.from('experiencias').insert({ titulo: 'Praia' }).select('id')).data[0];
await ana.rpc('mudar_estado', { p_experiencia: praia.id, p_estado: 'planejamento' });
await ana.rpc('mudar_estado', { p_experiencia: praia.id, p_estado: 'vivendo' });
lista = await avisosDe(`comeco:${praia.id}:%`);
confere('com o começo desligado, só Ana é avisada', lista.length === 1 && lista[0].membro_id === anaId, j({ data: lista }));

// --- Envio (sem rede) -------------------------------------------------------------------------------------
// Avisos com horário futuro, para a rotina de cada minuto não pegá-los antes do teste.
const depois = new Date(Date.now() + 3 * 24 * 3600 * 1000);
const antes = new Date(depois.getTime() - 60 * 1000).toISOString();
await servidor.from('avisos').update({ enviar_em: antes }).like('chave', `convite:${serra.id}:%`);
await servidor.from('avisos').update({ enviar_em: antes }).is('enviado_em', null).like('chave', `fotos:${serra.id}:%`);
await servidor.from('avisos').insert({
  membro_id: biaId, tipo: 'comeco', titulo: 'Praia', corpo: 'Teste', experiencia_id: praia.id,
  chave: `teste-desligado:${sufixo}`, enviar_em: antes,
});
r = await servidor.rpc('despachar_avisos', { p_agora: depois.toISOString(), p_enviar: false });
const mensagens = r.data ?? [];
const resultado = async (chave) => (await avisosDe(chave)).map((a) => `${a.membro_id === anaId ? 'ana' : 'bia'}:${a.resultado}`).sort();
confere('os dois já escreveram: os convites não saem', JSON.stringify(await resultado(`convite:${serra.id}:%`)) === '["ana:ja_escreveu","bia:ja_escreveu"]', j(r));
confere('aviso de um tipo desligado depois não sai', JSON.stringify(await resultado(`teste-desligado:${sufixo}`)) === '["bia:desligado"]');
const paraAna = mensagens.filter((m) => m.to === `ExponentPushToken[ana-${sufixo}]`);
confere('a mensagem vai para o celular de Ana, abrindo a experiência', paraAna.some((m) => m.data?.url === `laco://experiencia/${serra.id}` && m.channelId === 'avisos'), j(r));
r = await servidor.rpc('despachar_avisos', { p_agora: depois.toISOString(), p_enviar: false });
confere('o que saiu não sai de novo', !(r.data ?? []).some((m) => m.to === `ExponentPushToken[ana-${sufixo}]` && m.data?.url === `laco://experiencia/${serra.id}` && m.body === 'Bia guardou fotos novas.'), j(r));
r = await ana.rpc('despachar_avisos', {});
confere('o app não dispara o envio', Boolean(r.error), j(r));

// --- Sair da conta ------------------------------------------------------------------------------------------
r = await ana.rpc('esquecer_dispositivo', { p_token: `ExponentPushToken[ana-${sufixo}]` });
const restantes = (await servidor.from('dispositivos').select('token').eq('membro_id', anaId)).data ?? [];
confere('ao sair, o celular de Ana deixa de receber', !r.error && restantes.length === 0, j(r));

// Limpeza.
for (const e of [serra, praia]) await servidor.from('experiencias').delete().eq('id', e.id);
await servidor.from('avisos').delete().like('chave', `teste-desligado:${sufixo}`);

console.log(falhas === 0 ? '\nTODOS OS TESTES DE AVISOS PASSARAM' : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
