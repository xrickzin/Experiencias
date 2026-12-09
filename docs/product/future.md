# Possibilidades futuras

> **Nada neste documento é requisito.** São ideias já discutidas, preservadas para não se perderem. Só viram requisito se forem movidas para [mvp.md](./mvp.md) por decisão explícita.

## Informações de planejamento
Categorias, tamanho, links, reservas, roteiro por dia e orçamento estimado entraram no MVP ([ADR 038](../decisions/038-proportional-planning.md)). Seguem futuras: lista para preparar ou levar (checklist), arquivos (PDF), registro de gastos, e a "vontade" de cada um com o sorteio de um desejo. Entram um tipo por vez, como estrutura explícita e tipada ([ADR 010](../decisions/010-explicit-typed-records.md)).

## Em Vivendo
- Vivendo com roteiro: momento atual e próximos momentos.
- Consultar navegação, registrar gastos, vídeos, locais, itens do roteiro realizados, alterar o roteiro.
- Tolerância a conexão ruim.

## Momento favorito em outros formatos
No MVP o momento favorito é sempre uma foto. Outros formatos (por exemplo, um trecho de texto) podem ser avaliados depois.

## Localização geográfica
Mapa dentro do app, coordenadas, geocoding, Places API (sugerir lugares ao digitar) e distância. No MVP o local é texto livre, com "Abrir no mapa" (pesquisa no Google Maps) e links de lugares do Google Maps ([ADR 039](../decisions/039-links-and-map.md)).

## Gestão do Laço
Sair ou desfazer o Laço, múltiplos Laços, troca de parceiro, transferência de experiências e troca segura da palavra-chave. Cada uma tem consequências sobre experiências, memórias, fotos e identidade, e precisa ser definida antes.

## Código aleatório no lugar da palavra-chave
Avaliado e adiado: no MVP a palavra-chave continua escolhida pelo casal ([ADR 016](../decisions/016-keyword-abuse-protection.md)).

## Término assistido
Com data de término clara, perguntar no dia seguinte se a experiência ainda está acontecendo (permanece em Vivendo e a informação temporal pode ser atualizada) ou terminou (avança para Memória). Sem data de término: sempre manual.

## Notificações
Convidar o casal a viver e lembrar, nunca cobrar produtividade. Os primeiros avisos e os widgets entraram no MVP ([ADR 046](../decisions/046-widgets-and-notifications.md)); seguem futuros os avisos contextuais durante o roteiro e "há um ano…".
- Durante a experiência, contextuais, quando fizer sentido. Ex.: "Daqui a pouco começa o próximo momento de vocês ❤️". Não uma notificação por etapa.
- Depois da experiência, convite para registrar a impressão. Ex.: "❤️ Uma lembrança de ontem. Como foi essa experiência para você?"

## Retrospectivas
Trazer de volta experiências antigas: lembrar uma experiência vivida há algum tempo, mostrar uma foto antiga, sugerir retrospectiva de um período, destacar momentos da história do casal.

## IA
Possível no futuro para retrospectivas, organização ou descoberta de padrões. **Nunca para substituir a expressão pessoal na escrita das memórias.**

## Outros
**Levar uma memória para o Instagram:** escolher as fotos e a ordem de um carrossel dentro da memória e entregar ao Instagram já prontos, com a legenda copiada. Viabilidade estudada em [open-questions.md](./open-questions.md). · Compartilhamento externo · sincronização complexa · metáfora visual do fio/laço ([vision.md](./vision.md#identidade-direção-conceitual)).
