# Sugestões quando o modelo não for encontrado

## O que muda
Quando a busca não encontra o modelo digitado, o robô continua avisando que não achou e agora mostra até 4 sugestões de aparelhos parecidos com o que foi digitado. É só tocar numa sugestão para pesquisar.

## Como as sugestões são escolhidas
Só aparecem aparelhos que têm algo em comum com o que a pessoa digitou:
- **Mesma marca ou apelido:** "galaxy", "iphone", "redmi" e "moto" puxam aparelhos dessa marca.
- **Mesmo número ou série:** "a16" sugere A15, A16 5G ou A17. "note 14" sugere Note 13 ou Note 14 Pro.
- **Palavras parecidas:** "pro", "plus", "max", "lite" e "5g" ajudam a desempatar.
- Os aparelhos que têm mais coisas em comum aparecem primeiro. Se nada tiver relação, o robô não mostra sugestões e só pede para digitar de outra forma.

Exemplo: digitando "galaxy a16 ultra", o robô diz que não achou e sugere "Galaxy A16 5G", "Galaxy A15" etc.

## Detalhes técnicos
- Em `src/routes/index.tsx`, criar `suggest(term)`: quebra o termo em pedaços, converte apelidos em marca e dá pontos para cada modelo (marca +2, mesmo pedaço +3, mesma série com número próximo +2, palavra igual +1). Ignora modelos com 0 pontos ou só com ponto de marca, quando houver pedaços além da marca. Retorna os 4 primeiros.
- Na resposta sem resultado, mostrar as sugestões como botões que chamam `send(modelo)`, no mesmo estilo das sugestões rápidas da mensagem de boas-vindas.
