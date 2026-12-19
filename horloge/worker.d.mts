// Types of horloge/worker.mjs (the clock's Worker), for the TypeScript tests.
export type EnvHorloge = {
  APP_CLIENT_ID?: string;
  INSTALLATION_ID?: string;
  CLE_APPLICATION?: string;
  ALERTE_DESTINATION?: string;
  /** A one-off trial of the e-mail: the UTC hour (YYYY-MM-DDTHH) of the turn that writes it. */
  ESSAI_COURRIEL?: string;
  ALERTE?: {
    send(message: {
      to: string;
      from: { email: string; name: string };
      subject: string;
      text: string;
    }): Promise<unknown>;
  };
};
export function cleEnPkcs8(pkcs1: Uint8Array): Uint8Array;
export function tour(maintenant: number, env: EnvHorloge): Promise<void>;
declare const worker: {
  scheduled(
    controleur: { scheduledTime: number },
    env: EnvHorloge,
    ctx: { waitUntil(p: Promise<unknown>): void },
  ): Promise<void>;
};
export default worker;
