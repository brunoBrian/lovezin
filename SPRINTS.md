# Recordarme — Sprints de Melhorias

## Sprint 1 — Quick wins de alto impacto

| #   | Melhoria                                                                                              | Area      | Complexidade | Status  |
| --- | ----------------------------------------------------------------------------------------------------- | --------- | ------------ | ------- |
| 1   | **Datas por extenso** — formatar datas como "18 de setembro de 2025"                                  | Presente  | Baixa        | Feito   |
| 2   | **Sem banner de cookies/pixels no presente** — remover consent banner e pixels de `/h/` e `/exemplo/` | Presente  | Baixa        | Feito   |
| 3   | **Tirar rotulos de bastidor** — remover "Ato 1 de 4 - Envelope", "Dedicatoria", "Climax"              | Presente  | Baixa        | Feito   |
| 4   | **Reacao atras de um botao** — esconder formulario atras de botao "Responder para [nome]"             | Presente  | Baixa        | Feito   |
| 5   | **Corrigir subtitulo da dedicatoria** — resposta da entrevista nao vaza como subtitulo                | Criacao   | Baixa        | Revisar |
| 6   | **Limite de tentativas do PIN** — bloqueio progressivo apos 5 erros                                   | Seguranca | Media        | Feito   |

## Sprint 2 — Experiencia de abertura (presente)

| #   | Melhoria                                                                                       | Area     | Complexidade | Status  |
| --- | ---------------------------------------------------------------------------------------------- | -------- | ------------ | ------- |
| 7   | **Abertura com quem da e quem recebe** — tela inicial "Nanny, o Bruno preparou isto para voce" | Presente | Media        | Feito   |
| 8   | **Campos de quem da e quem recebe** — separar no formulario (pre-requisito do #7)              | Criacao  | Media        | Feito   |
| 9   | **Contador em destaque** — aparecer no final + versao pequena na abertura, com segundos        | Presente | Media        | Feito   |
| 10  | **Contador obrigatorio no formulario** — data obrigatoria em ocasioes com contador             | Criacao  | Baixa        | Feito   |
| 11  | **Final emocional** — ultimo ato com contador, foto grande, carta final, frase de fecho        | Presente | Alta         | Feito   |
| 12  | **Carta final guiada** — etapa propria com 3 perguntas + IA                                    | Criacao  | Alta         | Feito   |

## Sprint 3 — Seguranca e infraestrutura

| #   | Melhoria                                                                       | Area       | Complexidade | Status  |
| --- | ------------------------------------------------------------------------------ | ---------- | ------------ | ------- |
| 13  | **Atualizar Next.js e React** — correcoes de seguranca                         | Seguranca  | Media        | Rodar pnpm install |
| 14  | **Fotos que nao expiram** — URLs de midia funcionando apos 7 dias              | Seguranca  | Alta         | Feito   |
| 15  | **Cota de IA por rascunho** — limite principal por draft, IP como teto folgado | Seguranca  | Media        | Feito   |
| 16  | **Limite de reacoes** — maximo por historia/visitante, validacao server-side   | Seguranca  | Media        | Feito   |
| 17  | **Carregar so as fontes do tema** — cada historia baixa so seu par             | Desempenho | Media        | Feito   |

## Sprint 4 — Polimento do presente

| #   | Melhoria                                                                                                       | Area     | Complexidade | Status  |
| --- | -------------------------------------------------------------------------------------------------------------- | -------- | ------------ | ------- |
| 18  | **Envelope que abre de verdade** — animacao de lacre/envelope                                                  | Presente | Alta         | Feito   |
| 19  | **Carta revelada aos poucos** — linha a linha, tipografia de carta                                             | Presente | Media        | Feito   |
| 20  | **Momentos revelados um a um** — entrada ao rolar, foto primeiro, texto depois                                 | Presente | Media        | Feito   |
| 21  | **Navegacao de presente** — botao "Continuar" / deslizar, sem Anterior/Proximo                                 | Presente | Media        | Feito   |
| 22  | **Galeria em tela cheia** — lightbox com deslizar entre fotos                                                  | Presente | Media        | Feito   |
| 23  | **Player de audio proprio** — botao estilizado com tema                                                        | Presente | Media        | Feito   |
| 24  | **Cartao de musica compacto** — sem miniatura, musica entre atos (avaliar usar youtube ou outro player gratis) | Presente | Media        | Feito   |

## Sprint 5 — Criacao e validacao

| #   | Melhoria                                                                     | Area    | Complexidade | Status  |
| --- | ---------------------------------------------------------------------------- | ------- | ------------ | ------- |
| 25  | **Aviso de historia curta antes de pagar** — checklist com atalhos           | Criacao | Media        | Feito   |
| 26  | **Ver como quem recebe** — preview completo antes do Pix                     | Criacao | Alta         | Feito   |
| 27  | **Validar a musica** — testar embed ao colar link                            | Criacao | Media        | Feito   |
| 28  | **Bloquear foto repetida** — deduplicacao na galeria                         | Criacao | Baixa        | Feito   |
| 29  | **Mais fotos por plano** — ajustar limites                                   | Criacao | Baixa        | Feito   |
| 30  | **Temas completos** — ajustar caso precise os temas Oceano, Rustico, Galaxia | Criacao | Alta         | Feito   |
| 31  | **Contador de Maes, Pais e Natal** — "Dias desde" com marco, Natal pos-25    | Criacao | Media        | Feito   |

## Sprint 6 — Venda e operacao

| #   | Melhoria                                                                        | Area      | Complexidade | Status  |
| --- | ------------------------------------------------------------------------------- | --------- | ------------ | ------- |
| 32  | **E-mail de rascunho abandonado/Pix expirado** — lembretes 1h e 24h             | Venda     | Alta         | Feito   |
| 33  | **Limpar HTML da landing** — sem "Carregando...", sem duplicacoes               | Venda     | Media        | Feito   |
| 34  | **Presente abrindo no topo da landing** — animacao de celular                   | Venda     | Alta         | Feito   |
| 35  | **Apagar minha historia** — LGPD, delete completo pelo link de edicao           | Seguranca | Media        | Feito   |
| 36  | **Painel interno** — ANALISAR - busca por email, reenviar, estornar, ver custos | Operacao  | Alta         | A fazer |
| 37  | **Teste completo por ocasiao** — E2E por ocasiao com PIN, agendamento, lacrada  | Operacao  | Alta         | Feito   |
| 38  | **Termos coerentes com link eterno** — alinhar termos com FAQ                   | Operacao  | Baixa        | Feito   |

## Sprint 7 — Nice-to-haves

| #   | Melhoria                                                                   | Area     | Complexidade | Status  |
| --- | -------------------------------------------------------------------------- | -------- | ------------ | ------- |
| 39  | **Cartas lacradas no fim** — secao "Para abrir depois"                     | Presente | Media        | Feito   |
| 40  | **"Feito com Recordarme" com link** — CTA discreto pos-final               | Presente | Baixa        | Feito   |
| 41  | **Celebracao no final** — animacao de tema (petalas, estrelas, neve)       | Presente | Media        | Feito   |
| 42  | **Segunda visita** — historia direto, opcao "abrir de novo como surpresa"  | Presente | Media        | Feito   |
| 43  | **Correcao ortografica automatica** — ao publicar, sem gastar cota IA      | Criacao  | Media        | Feito   |
| 44  | **Plano da landing ja marcado** — "Comecar com Inesquecivel" pre-seleciona | Criacao  | Baixa        | Feito   |
| 45  | **Ajustes de texto** — FAQ e titulo da aba                                 | Venda    | Baixa        | Feito   |
