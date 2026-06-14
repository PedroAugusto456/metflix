# Watch Duo

App web estilo Rave para duas pessoas assistirem vídeo sincronizado no celular, com chat em tempo real.

## O que funciona

- Celular pelo navegador.
- Sala privada por código.
- Chat em tempo real.
- YouTube sincronizado.
- Link direto de vídeo `.mp4` sincronizado.
- Interface responsiva para celular.

## Limitações importantes

- Netflix, Prime Video, Disney+, Crunchyroll e sites com DRM não funcionam.
- Muitos sites bloqueiam reprodução dentro de outros apps por segurança.
- Para YouTube, alguns vídeos podem bloquear incorporação.
- No celular, às vezes é necessário tocar manualmente em Play por causa das regras de autoplay do navegador.

## Como rodar no computador

```bash
npm install
npm start
```

Depois abra:

```txt
http://localhost:3000
```

## Como usar no celular

Para usar em dois celulares, você precisa hospedar o projeto em algum serviço que rode Node.js, por exemplo Render, Railway, VPS ou AlwaysData com Node.

Depois os dois celulares acessam o mesmo link, colocam o mesmo código de sala e entram.

## Como usar

1. Digite seu nome.
2. Gere ou digite um código de sala.
3. A outra pessoa entra usando o mesmo código.
4. Cole um link do YouTube ou um link direto `.mp4`.
5. Use Play/Pausar ou o botão "Me sincronizar".
