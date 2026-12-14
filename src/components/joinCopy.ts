/** Textos das duas telas de entrada na sala (pelo QR/link e pelo botão "Entrar na sala"): os mesmos nas duas. */
export const JOIN_COPY = {
  intro: 'Digite o código da sala, diga quem você é e entre.',
  codeLabel: 'Código da sala',
  codeHint: '4 a 6 letras ou números que aparecem na TV.',
  paste: 'Colar código',
  pasted: '✓ Código colado!',
  pasteFailed: 'Digite o código',
  /** curto para caber ao lado da figura em 360 px */
  namePlaceholder: 'Nome ou apelido',
  roleLabel: 'Como você entra',
  rolePlayer: 'Jogador',
  roleMaster: 'Controle mestre (VIP)',
  submit: 'Entrar na sala ➔',
  submitting: 'Entrando na sala...',
  errorCode: 'Digite o código da sala: 4 a 6 letras ou números que aparecem na TV.',
  errorName: 'Diga quem você é: toque no seu nome ou digite um apelido.',
  nameTaken: (message: string, suggestion: string) => `${message} Que tal "${suggestion}"? Toque em entrar de novo.`
} as const;
