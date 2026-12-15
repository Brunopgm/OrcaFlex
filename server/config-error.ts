/** The server's Firebase setup is missing or wrong: the API answers `500 notConfigured`. */
export class FirestoreConfigError extends Error {
  override name = 'FirestoreConfigError'
}
