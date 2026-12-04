// Galeria do aparelho com expo-image-picker: pede permissão e devolve a foto escolhida,
// recortada em quadrado. Antes de devolver, a foto é reduzida e recomprimida em JPEG com
// expo-image-manipulator: fotos de celular passam fácil de 4,5 MB, o limite de corpo de
// requisição do servidor na Vercel, e o upload voltava 413.

import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import type { LocalFile } from "@/model/services/iApiService";
import type { IImagePickerService } from "@/model/services/iImagePickerService";

/** Lado maior da foto enviada: nítida nas telas do app e com poucas centenas de KB. */
const LADO_MAXIMO = 1600;
const QUALIDADE = 0.7;

export class ExpoImagePickerService implements IImagePickerService {
  async pickImage(): Promise<LocalFile | null> {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) return null;
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: QUALIDADE,
    });
    const foto = resultado.canceled ? null : resultado.assets[0];
    if (!foto) return null;

    const contexto = ImageManipulator.manipulate(foto.uri);
    if (Math.max(foto.width, foto.height) > LADO_MAXIMO) {
      contexto.resize(foto.width >= foto.height ? { width: LADO_MAXIMO, height: null } : { width: null, height: LADO_MAXIMO });
    }
    const imagem = await contexto.renderAsync();
    const reduzida = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: QUALIDADE });
    return { uri: reduzida.uri, mimeType: "image/jpeg", name: "foto.jpg" };
  }
}
