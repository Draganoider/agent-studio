/** Tries a download again when the connection failed. An answer such as "not found" is final. */
export async function retry<T>(load: () => Promise<T>, waits = [250, 1000, 3000]): Promise<T> {
  for (const wait of waits) {
    try {
      return await load();
    } catch (e) {
      const status = (e as { response?: Response }).response?.status;
      if (status && status < 500) throw e;
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  return load();
}
