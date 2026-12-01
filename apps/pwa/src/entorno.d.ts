/**
 * Variables públicas de la PWA. Se declaran para poder leerlas con acceso por
 * propiedad (`process.env.NEXT_PUBLIC_API_URL`): Next.js solo sustituye en la
 * compilación esa forma literal, y `noPropertyAccessFromIndexSignature`
 * rechazaría el acceso si la variable no estuviera declarada.
 */
declare namespace NodeJS {
  interface ProcessEnv {
    readonly NEXT_PUBLIC_API_URL?: string;
    readonly NEXT_PUBLIC_APP_NAME?: string;
    readonly NEXT_PUBLIC_GPS_ACCURACY_THRESHOLD_M?: string;
  }
}
