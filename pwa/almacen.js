// Guarda albumes, fotos y proyectos de collage dentro del telefono (IndexedDB).
// Nada sale del telefono. Si se borra la app de la pantalla de inicio, esto se borra con ella;
// las fotos originales de la app Fotos no se tocan nunca.
//   albumes:   { id, nombre, creado }
//   fotos:     { id, album, blob, mini, nombre, fecha, look, intensidad, conFecha, marco, encuadre, orden }
//              encuadre: null o { x, y, zoom } (donde queda la foto dentro del marco; ver app.js)
//   proyectos: { id, nombre, creado, fotos: [idFoto], collages: [{ id, estilo, semilla, fotos: [idFoto], L, mini, creado }] }
let conexion = null;

function abrir() {
  conexion ??= new Promise((ok, mal) => {
    const r = indexedDB.open('revelado', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('albumes', { keyPath: 'id' });
      d.createObjectStore('fotos', { keyPath: 'id' }).createIndex('album', 'album');
      d.createObjectStore('proyectos', { keyPath: 'id' });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
  return conexion;
}

// Corre `pedir(stores)` en una transaccion y devuelve el resultado del pedido cuando termina.
async function tx(nombres, modo, pedir) {
  const d = await abrir();
  return new Promise((ok, mal) => {
    const t = d.transaction(nombres, modo);
    const stores = [].concat(nombres).map(n => t.objectStore(n));
    const pedido = pedir(...stores);
    t.oncomplete = () => ok(pedido?.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

export const todos = store => tx(store, 'readonly', s => s.getAll());
export const uno = (store, id) => tx(store, 'readonly', s => s.get(id));
export const guardar = (store, obj) => tx(store, 'readwrite', s => { s.put(obj); });
export const borrar = (store, id) => tx(store, 'readwrite', s => { s.delete(id); });
export const fotosDe = album => tx('fotos', 'readonly', s => s.index('album').getAll(album));

// Borra el album y todas sus fotos juntos (o nada, si algo falla).
export const borrarAlbum = id => tx(['albumes', 'fotos'], 'readwrite', (a, f) => {
  a.delete(id);
  f.index('album').openKeyCursor(IDBKeyRange.only(id)).onsuccess = e => {
    const c = e.target.result; if (c) { f.delete(c.primaryKey); c.continue(); }
  };
});

// Pide al navegador que no borre estos datos cuando falta espacio.
export const pedirPersistente = () => navigator.storage?.persist?.().catch(() => {});
