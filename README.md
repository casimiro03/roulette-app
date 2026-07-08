# ruleta de decisiones

```
pip install -r requirements.txt
python app.py
```

abrí http://127.0.0.1:5000

## cómo cargar opciones

1. pegá texto en el textarea (una opción por línea) o subí un `.txt` — se vuelca al textarea, no se manda solo.
2. `agregar` suma esas líneas a lo que ya está en la ruleta (ignora duplicados exactos).
3. `reemplazar todo` tira la ruleta actual y la arma de cero con esas líneas. sirve para pivotar a otro tema/escenario sin tocar código.
4. cada opción de la lista tiene su `×` para borrarla individualmente — desaparece de la lista y de la ruleta.

## dónde vive todo

- `data/entries.json` — estado real de la ruleta (se crea solo, no lo edites a mano salvo que sepas lo que hacés).
- `data/seed.txt` — arranque inicial, solo se usa la primera vez que `entries.json` no existe. son las 6 tareas de tu roadmap de grafos. borralo o vaciá la ruleta desde la UI si no lo querés.
- nada de contenido de la ruleta está hardcodeado en `app.py` ni en `script.js`.
