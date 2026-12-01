/** Abre um endereço no app de mapas do aparelho. */
export interface IMapsService {
  openAddress(address: string): Promise<void>;
}
