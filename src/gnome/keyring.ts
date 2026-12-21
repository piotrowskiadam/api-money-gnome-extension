import Secret from 'gi://Secret?version=1';

let credentialSchema: any = null;

function getCredentialSchema(): any {
  if (!credentialSchema) {
    credentialSchema = new Secret.Schema(
      'org.gnome.shell.extensions.api-money.Credentials',
      Secret.SchemaFlags.NONE,
      {
        'account-id': Secret.SchemaAttributeType.STRING,
      },
    );
  }
  return credentialSchema;
}

export function storeCredentials(
  accountId: string,
  label: string,
  credentials: Record<string, string>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    Secret.password_store(
      getCredentialSchema(),
      { 'account-id': accountId },
      Secret.COLLECTION_DEFAULT,
      `API Money: ${label}`,
      JSON.stringify(credentials),
      null,
      (_source: any, result: any) => {
        try {
          const ok = Secret.password_store_finish(result);
          if (!ok) {
            reject(new Error('Failed to store credentials in GNOME Keyring'));
            return;
          }
          resolve();
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );
  });
}

export function lookupCredentials(
  accountId: string,
): Promise<Record<string, string> | null> {
  return new Promise((resolve, reject) => {
    Secret.password_lookup(
      getCredentialSchema(),
      { 'account-id': accountId },
      null,
      (_source: any, result: any) => {
        try {
          const raw = Secret.password_lookup_finish(result);
          if (!raw) {
            resolve(null);
            return;
          }
          const parsed: unknown = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            resolve(null);
            return;
          }
          const creds: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
            if (typeof v === 'string') {
              creds[k] = v;
            }
          }
          resolve(creds);
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );
  });
}

export function deleteCredentials(accountId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    Secret.password_clear(
      getCredentialSchema(),
      { 'account-id': accountId },
      null,
      (_source: any, result: any) => {
        try {
          Secret.password_clear_finish(result);
          resolve();
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );
  });
}
