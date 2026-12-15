import * as Location from 'expo-location';

export type LatLng = { lat: number; lng: number };

/** Konum servisi bazen hiç cevap vermiyor; belirtilen sürede gelmezse null döner. */
export const within = <V>(p: Promise<V>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/**
 * Kullanıcının konumu. ask true ise izin yoksa sorulur. İzin verilmezse ya da konum alınamazsa null.
 * Önce son bilinen konum denenir, yoksa anlık konum beklenir.
 */
export async function myPosition(ask = true): Promise<LatLng | null> {
  try {
    let { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted' && ask && canAskAgain) ({ status } = await Location.requestForegroundPermissionsAsync());
    if (status !== 'granted') return null;
    const last = await within(Location.getLastKnownPositionAsync({ maxAge: 2 * 60000 }), 2000);
    const pos = last ?? (await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 10000));
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}
