// Mapas pelo Linking do React Native: no Android, geo: deixa a pessoa escolher o app de mapas;
// no iOS, abre o Apple Maps. Se nenhum app atender (ou na web), cai no Google Maps pelo navegador.

import { Linking, Platform } from "react-native";

import type { IMapsService } from "@/model/services/iMapsService";

export class LinkingMapsService implements IMapsService {
  async openAddress(address: string): Promise<void> {
    const busca = encodeURIComponent(address);
    const web = `https://www.google.com/maps/search/?api=1&query=${busca}`;
    const nativo = Platform.select({ android: `geo:0,0?q=${busca}`, ios: `maps:0,0?q=${busca}` });
    if (nativo) {
      try {
        await Linking.openURL(nativo);
        return;
      } catch {
        // Sem app de mapas: segue para o navegador.
      }
    }
    await Linking.openURL(web);
  }
}
