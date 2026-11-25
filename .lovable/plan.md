# Pergunta de continuação após a resposta

## O que muda
Logo depois que o assistente mostra as películas compatíveis, aparece um novo balão do robô com a pergunta:
"Quais outros modelos você gostaria de consultar?"

- Aparece só quando a busca encontrou compatíveis.
- Quando não encontra nada, continua a mensagem atual pedindo para digitar o modelo de outra forma.
- Usa o mesmo visual de "Assistente com avatar" (robô ao lado e balão arredondado).

## Detalhes técnicos
- Em `src/routes/index.tsx`, depois que a resposta digitando é trocada pelo resultado, adicionar uma mensagem de texto do bot com a pergunta se `matches` encontrar algum modelo.
