// 2-Way End-to-End Encryption (ECDH P-256 + AES-GCM 256) with Multi-Device Key Backup

const PRIVATE_KEY_STORAGE = 'akashvani_e2ee_private_key';

function bufToBase64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

function base64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function deriveWrappingKey(password, saltBytes) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Generate a new ECDH P-256 keypair and wrap the private key with the user's password
 * so it can be seamlessly decrypted on any device at login.
 */
export async function generateAndWrapKeys(password) {
  const keyPair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  );

  const publicKeyJwk = await window.crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await window.crypto.subtle.exportKey('jwk', keyPair.privateKey);

  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveWrappingKey(password, salt);

  const encodedPriv = new TextEncoder().encode(JSON.stringify(privateKeyJwk));
  const encryptedPriv = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    encodedPriv
  );

  // Cache unwrapped private key locally for this session
  localStorage.setItem(PRIVATE_KEY_STORAGE, JSON.stringify(privateKeyJwk));

  return {
    publicKey: JSON.stringify(publicKeyJwk),
    encryptedPrivateKey: bufToBase64(encryptedPriv),
    keySalt: bufToBase64(salt),
    keyIv: bufToBase64(iv),
  };
}

/**
 * Unwrap the user's private key on a new device using their login password.
 */
export async function unwrapAndStorePrivateKey(password, encryptedPrivateKey, keySalt, keyIv) {
  try {
    const salt = new Uint8Array(base64ToBuf(keySalt));
    const iv = new Uint8Array(base64ToBuf(keyIv));
    const wrappingKey = await deriveWrappingKey(password, salt);

    const decryptedBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      wrappingKey,
      base64ToBuf(encryptedPrivateKey)
    );

    const privateKeyJwkStr = new TextDecoder().decode(decryptedBuf);
    localStorage.setItem(PRIVATE_KEY_STORAGE, privateKeyJwkStr);
    return true;
  } catch (err) {
    console.error('Failed to unwrap private key:', err);
    return false;
  }
}

export function clearStoredPrivateKey() {
  localStorage.removeItem(PRIVATE_KEY_STORAGE);
}

async function getMyPrivateKey() {
  const raw = localStorage.getItem(PRIVATE_KEY_STORAGE);
  if (!raw) return null;
  const jwk = JSON.parse(raw);
  return window.crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveKey']
  );
}

async function deriveSharedAesKey(theirPublicKeyStr) {
  const myPrivateKey = await getMyPrivateKey();
  if (!myPrivateKey || !theirPublicKeyStr) return null;

  const theirPublicJwk = JSON.parse(theirPublicKeyStr);
  const theirPublicKey = await window.crypto.subtle.importKey(
    'jwk',
    theirPublicJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  return window.crypto.subtle.deriveKey(
    { name: 'ECDH', public: theirPublicKey },
    myPrivateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMessageContent(plaintext, theirPublicKeyStr) {
  try {
    const sharedKey = await deriveSharedAesKey(theirPublicKeyStr);
    if (!sharedKey) return { content: plaintext, isEncrypted: false, iv: null };

    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);
    const cipherBuf = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      sharedKey,
      encoded
    );

    return {
      content: bufToBase64(cipherBuf),
      isEncrypted: true,
      iv: bufToBase64(iv),
    };
  } catch (err) {
    console.error('Encryption failed, falling back to plaintext:', err);
    return { content: plaintext, isEncrypted: false, iv: null };
  }
}

export async function decryptMessageContent(ciphertext, ivStr, isEncrypted, theirPublicKeyStr) {
  if (!isEncrypted || !ivStr || !theirPublicKeyStr) return ciphertext;
  try {
    const sharedKey = await deriveSharedAesKey(theirPublicKeyStr);
    if (!sharedKey) return ciphertext;

    const iv = new Uint8Array(base64ToBuf(ivStr));
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      sharedKey,
      base64ToBuf(ciphertext)
    );

    return new TextDecoder().decode(plainBuf);
  } catch {
    return '🔒 Encrypted message (unable to decrypt on this device)';
  }
}
