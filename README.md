# Analista

Puntos de mejora de cada jefe de tus mazmorras y bandas en WoW Forever, para tu personaje: algo parecido a WoWAnalyzer, pero que se ve dentro del juego.

WoW Forever no deja a los addons leer el registro de combate, pero el juego sí lo escribe a un archivo. Por eso Analista tiene tres partes:

1. **El analizador** ([`Analyzer/`](Analyzer)), un programa de Node.js que corre en tu PC. Lee `Logs\WoWCombatLog-*.txt`, analiza cada jefe y deja el informe en `Data\Report.lua`.
2. **La aplicación** (`Analista.exe`, código en [`App/`](App)), como la de TSM: vive en la bandeja de Windows, junto al reloj, con su propio icono, y tiene el analizador funcionando mientras juegas.
3. **El addon**, que enseña el informe en una ventana (`/analista` o el botón del minimapa). El juego carga el informe al entrar o al hacer `/reload`, igual que TSM con los datos de su aplicación.

## Índice

1. [Uso](#uso)
2. [La aplicación](#la-aplicación)
3. [Qué analiza](#qué-analiza)
4. [Rotaciones](#rotaciones)
5. [El analizador por dentro](#el-analizador-por-dentro)
6. [El addon por dentro](#el-addon-por-dentro)
7. [Añadir una clase o una comprobación](#añadir-una-clase-o-una-comprobación)
8. [Pruebas](#pruebas)
9. [Estructura](#estructura)

---

## Uso

Hace falta [Node.js](https://nodejs.org/) 18 o más nuevo. El analizador no tiene dependencias: no hay que hacer `npm install`.

1. **Activa el registro de combate.** Con [FranTools](https://github.com/fran76yt/FranTools) se enciende solo al entrar en una mazmorra o banda. Sin él, escribe `/combatlog` al entrar. Conviene tener activado también *Registro de combate avanzado* (Sistema → Red), que es lo que trae la vida y el maná en cada línea.
2. **Juega** la mazmorra o la banda.
3. **Analiza:** abre `Analista.exe` (ver [La aplicación](#la-aplicación)). La primera vez se queda puesta para arrancar con Windows, así que después no hay que hacer nada: analiza sola cada vez que el juego escribe en el registro. Sin la aplicación, [`Analizar.cmd`](Analizar.cmd) hace lo mismo en una ventana de consola, o desde una terminal:

   ```bash
   cd Analyzer
   npm run analyze   # una vez
   npm run watch     # y seguir mirando
   ```

4. **En el juego:** `/reload` y `/analista`. Al entrar, si hay una visita nueva, un aviso en el chat dice cuántos jefes y cuántos puntos por mejorar tiene.

| Comando | Qué hace |
|---|---|
| `/analista` o `/analista` | Abre o cierra la ventana del informe (también con clic en el botón del minimapa) |
| `/analista minimapa` | Oculta o muestra el botón del minimapa |
| `/analista errores` | Errores de Lua apuntados (con un número, uno entero; `borrar`, vacía la lista) |
| `/analista ayuda` | Versión, de cuándo es el informe y los comandos |

La ventana tiene a la izquierda tus visitas (la más nueva arriba) con sus jefes, su DPS y cuántos puntos por mejorar tiene cada uno. A la derecha, el detalle del jefe elegido: los puntos ordenados por importancia (lo que más cuesta, arriba), con sus números y un consejo, de dónde sale tu daño y los talentos que llevabas en esa visita.

### Talentos

El registro de combate no dice qué talentos llevas, y no se juega igual con unos que con otros (con Arruinar cambia el relleno, con Ocaso la Descarga se vuelve instantánea...). Por eso el addon los apunta: al entrar en el juego y cada vez que los cambias, guarda la lista con la hora en sus datos de la cuenta (`AnalistaTalents`). El analizador los lee de `WTF\Account\<cuenta>\SavedVariables\Analista.lua` y juzga cada visita con los talentos que llevabas entonces; en el detalle salen al final.

- WoW escribe esos datos al hacer `/reload` o salir del juego. Si cambias de talentos y juegas sin recargar, la visita se juzga con los de antes hasta el siguiente `/reload`; entonces se vuelve a analizar sola.
- Las visitas de antes de instalar esto no tienen talentos ("Sin apuntar"): las reglas que dependen de un talento se dan por buenas en ellas.
- Forever usa el árbol de talentos moderno (`C_ClassTalents` / `C_Traits`); se guarda el ID del hechizo de cada talento, que no depende del idioma.

El informe solo enseña al personaje que está jugando. El archivo `Data\Report.lua` lleva los nombres de quienes iban en tu grupo, así que no se sube al repositorio (está en `.gitignore`).

## La aplicación

`Analista.exe` es la parte que se ve en Windows, como la aplicación de TSM:

- **Icono en la bandeja**, junto al reloj. Dorado mientras vigila; gris en pausa. Doble clic abre la ventana; clic derecho, el menú: *Abrir*, *Analizar ahora*, *Pausar / Reanudar* y *Salir*.
- **Ventana:** qué está haciendo (vigilando, analizando, en pausa o con un error), de qué carpeta lee los registros, cuándo fue el último análisis, tus últimas visitas con cuántos puntos por mejorar tienen, y la actividad reciente.
- **Cerrar la ventana la minimiza** a la bandeja: sigue funcionando. La primera vez lo explica un aviso. Para cerrarla de verdad, *Salir* en el menú.
- **Avisos:** cuando aparece una visita nueva, un aviso de Windows lo dice: *"Análisis nuevo de Avería: Castillo de Colmillo Oscuro, 8 jefes, 24 puntos por mejorar. En el juego: /reload y /analista."*
- **Rotaciones:** el botón *Rotaciones* (o *Editar rotaciones* en el menú) abre el [editor de rotaciones](#el-editor); al guardar una, se vuelve a analizar solo. Si una tiene errores, la actividad y un aviso lo dicen.
- **Se puede desactivar:** *Pausar* deja de analizar (y lo recuerda al volver a abrirla), la casilla *Arrancar con Windows* lo quita del arranque y *Salir* la cierra.
- **Una sola copia:** si se abre otra vez, enseña la ventana de la que ya estaba abierta.

Por dentro lanza el analizador (`node Analyzer\src\cli.js --watch --status-json`) sin ventana y lee lo que cuenta, una línea JSON por momento. Si el analizador se cae, lo vuelve a lanzar con esperas crecientes. Al salir le cierra la entrada y el analizador termina solo.

El arranque con Windows es un valor en `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` (solo para tu usuario, sin permisos de administrador). Los ajustes (pausa y avisos ya vistos) están en `%APPDATA%\Analista\settings.ini`.

**Compilarla:** doble clic en [`App/build.cmd`](App/build.cmd). Usa el compilador de C# que trae Windows (.NET Framework 4), así que no hay que instalar nada, y deja `Analista.exe` en la carpeta del addon. El icono es propio, dibujado con [`App/branding/make_icon.py`](App/branding/make_icon.py) (Pillow), sin arte de Blizzard.

| Archivo | Qué hace |
|---|---|
| [`Program.cs`](App/src/Program.cs) | Entrada: una sola copia; con `--minimized` empieza en la bandeja y con `--rotaciones` abre el editor |
| [`TrayApp.cs`](App/src/TrayApp.cs) | Icono de la bandeja, menú, avisos, pausa y lo que hace cada botón |
| [`MainWindow.cs`](App/src/MainWindow.cs) | La ventana; la X la esconde |
| [`AnalyzerProcess.cs`](App/src/AnalyzerProcess.cs) | Lanza, vigila, relanza y para el analizador |
| [`AnalyzerStatus.cs`](App/src/AnalyzerStatus.cs) | Lee las líneas JSON del analizador |
| [`NodeLocator.cs`](App/src/NodeLocator.cs) | Busca `node.exe` |
| [`Autostart.cs`](App/src/Autostart.cs) | Arrancar con Windows |
| [`Settings.cs`](App/src/Settings.cs) | Ajustes en `%APPDATA%` |
| [`Format.cs`](App/src/Format.cs) | Fechas y textos cortos |
| [`AppInfo.cs`](App/src/AppInfo.cs) | Constantes: nombres, rutas y tiempos |
| [`RotationEditor.cs`](App/src/RotationEditor.cs) | El editor de rotaciones: la ventana; lo que hace cada botón, en [`RotationEditorActions.cs`](App/src/RotationEditorActions.cs) |
| [`RotationDocument.cs`](App/src/RotationDocument.cs) | La rotación que se edita: reglas, hechizos, cambios sin guardar |
| [`RuleList.cs`](App/src/RuleList.cs) | Las reglas como tarjetas, que se reordenan arrastrando |
| [`RuleEditor.cs`](App/src/RuleEditor.cs) | La regla elegida: hechizo, grupo, condiciones ([`ConditionRow.cs`](App/src/ConditionRow.cs)) y consejo |
| [`SpellsPage.cs`](App/src/SpellsPage.cs) | Hechizos, efectos y talentos ([`EntryGrid.cs`](App/src/EntryGrid.cs)), y añadirlos desde el registro o los talentos apuntados ([`PickEntriesDialog.cs`](App/src/PickEntriesDialog.cs)) |
| [`ImportDialog.cs`](App/src/ImportDialog.cs) | Importar una lista de SimulationCraft |
| [`TryPage.cs`](App/src/TryPage.cs) | Probar la rotación con el último registro |
| [`NewRotationDialog.cs`](App/src/NewRotationDialog.cs) | Crear una rotación nueva |
| [`RotationTool.cs`](App/src/RotationTool.cs) | Las órdenes al analizador (`node Analyzer\src\tool.js`) |
| [`ConditionSchema.cs`](App/src/ConditionSchema.cs) | Las condiciones que existen (las da el analizador) y las frases de cada regla |
| [`Json.cs`](App/src/Json.cs), [`EditorStyle.cs`](App/src/EditorStyle.cs) | Ayudas de JSON; medidas, colores y textos del editor |

## Qué analiza

De cada jefe (de `ENCOUNTER_START` a `ENCOUNTER_END`), solo lo tuyo y lo de tu mascota:

| Comprobación | Qué mira | Archivo |
|---|---|---|
| Rotación | Cada pulsación frente a lo que tocaba según la rotación editable de tu clase: porcentaje de aciertos y los fallos que más se repiten (ver [Rotaciones](#rotaciones)) | [`rotation.js`](Analyzer/src/checks/rotation.js) |
| Muertes | Cuándo moriste, los últimos golpes (qué y de quién) y el daño de los 5 s de antes | [`deaths.js`](Analyzer/src/checks/deaths.js) |
| Tiempo lanzando | Qué parte de la pelea estuviste haciendo algo (lanzar, canalizar, varita) y los huecos más largos; la espera del principio, a que el tanque coja el agro, no cuenta | [`activity.js`](Analyzer/src/checks/activity.js) |
| DoTs y maldiciones | Qué parte de la pelea tuvo el jefe cada efecto que usas, cuándo lo pusiste la primera vez, cuántas veces se cayó y si faltó al final | [`dots.js`](Analyzer/src/checks/dots.js) |
| Maná | Tiempo por debajo del 10 %, hasta dónde bajaste, hechizos que no salieron por falta de maná y cuántas veces recuperaste (Transfusión de vida) | [`mana.js`](Analyzer/src/checks/mana.js) |
| Mascota | Si estuvo en la pelea, cuánto daño hizo y si murió | [`pet.js`](Analyzer/src/checks/pet.js) |
| Lanzamientos fallidos | Pulsar hechizos aún no listos, fuera de alcance o sin línea de visión | [`failures.js`](Analyzer/src/checks/failures.js) |
| Daño | Tu DPS (con la mascota) y de qué hechizos sale | [`damage.js`](Analyzer/src/checks/damage.js) |
| Otras veces | Tu DPS frente a tu mejor marca y la vez anterior contra el mismo jefe, con todos los registros que haya en `Logs` | [`history.js`](Analyzer/src/history.js) |

Cada punto tiene un nivel: **por mejorar** (rojo), **mejorable** (naranja), **dato** (azul) o **bien** (verde). Los umbrales están en [`Analyzer/src/config.js`](Analyzer/src/config.js).

De momento solo hay datos de **bruja** ([`classes/warlock.js`](Analyzer/src/classes/warlock.js) y la rotación de aflicción). Con otra clase se analiza lo que no depende de ella: muertes, tiempo lanzando, fallos y daño.

Lo que todavía no mira: las peleas contra bichos entre jefes, el daño evitable (el registro no dice qué se podía esquivar) y los consumibles.

## Rotaciones

Lo más listo de Analista: compara cada pulsación tuya con lo que tocaba según una **lista de prioridades**, como el asistente de un botón de retail, pero mirando atrás. En cada momento en que decidiste qué lanzar, reconstruye cómo estaba todo (qué DoTs tenía el jefe y cuánto les quedaba, tus efectos, tu maná y tu vida, la vida del jefe, qué estaba en reutilización y cuánto le quedaba de vida al jefe) y mira qué habría elegido la lista. Así sale:

- **Rotación: 64 % de aciertos**: de todas tus decisiones, cuántas fueron lo que tocaba.
- **Los fallos que más se repiten**, con su momento y el porqué: *"4 veces Disparar (varita) cuando tocaba Corrupción. Renueva Corrupción en cuanto caiga. Fue a los 24 s, 48 s, 50 s, 1:12."*

En retail ese asistente funciona en directo; en Forever no se puede, porque el juego oculta las auras a los addons en combate. Por eso aquí se hace después, con el registro.

Las rotaciones están en [`Rotations/`](Rotations), una por clase y especialización ([`warlock-affliction.json`](Rotations/warlock-affliction.json) es la de bruja aflicción). No hay que programar: cuando un parche cambie algo (la duración de un DoT, un talento nuevo, otra prioridad), se cambia la rotación y el próximo análisis ya usa lo nuevo.

### El editor

El botón *Rotaciones* de la aplicación abre un editor visual:

- **Prioridades:** cada regla es una tarjeta con su número, el hechizo y sus condiciones en palabras (*"Cuando a Corrupción le quedan menos de 1 s en el jefe y al jefe le quedan más de 9 s de vida"*). Se reordenan arrastrando o con *Subir* y *Bajar*. A la derecha se edita la elegida: el hechizo, si está activa, su grupo, sus condiciones (cada una con un desplegable de qué se mira y su valor) y el consejo que sale cuando se falla.
- **Hechizos y efectos:** tres tablas como una hoja de cálculo: hechizos, efectos tuyos y talentos. *Añadir desde mi último registro* enseña lo que lanzaste en tu último registro de esa clase, con sus IDs y cuántas veces, y añade lo que marques: nadie tiene que saberse los IDs. Si ya había un hechizo con ese nombre, se le suman los rangos nuevos. *Añadir de mis talentos* hace lo mismo con los últimos talentos que ha apuntado el addon (ver [Talentos](#talentos)).
- **Probar:** analiza tu último registro con la rotación tal y como está en el editor, sin guardarla, y la compara con la guardada jefe a jefe (en verde si mejora, en rojo si empeora), con los fallos que más se repiten.
- **Comprobación al momento:** medio segundo después de cada cambio se mira si la rotación está bien; los errores salen abajo en palabras y la tarjeta de la regla con el error, en rojo.
- **Guardar** (o Ctrl+S): escribe el archivo y el analizador vuelve a analizar solo. Antes se guarda una copia de lo que había en `Rotations/Backups/` (las 10 últimas de cada una). *Deshacer cambios* vuelve a lo guardado.
- **Nueva…:** una rotación vacía para otra clase o especialización.

El editor no tiene su propia forma de leer ni de comprobar las rotaciones: se lo pide al analizador ([`tool.js`](Analyzer/src/tool.js)), así que lo que da por bueno es exactamente lo que el analizador va a usar. Las condiciones de los desplegables también salen del analizador: una condición nueva aparece sola en el editor.

### Importar de SimulationCraft

*Importar de SimulationCraft* convierte una lista de acciones de [SimulationCraft](https://github.com/simulationcraft/simc) (las líneas `actions=...` y `actions+=/...`) en reglas de la rotación abierta. Una lista sale del informe completo de una simulación de Raidbots, de la carpeta `ActionPriorityLists` de SimulationCraft o de lo que comparta alguien. Antes de usarla se ve qué se ha hecho con cada línea:

| SimulationCraft | Analista |
|---|---|
| `!ticking`, `!dot.corruption.ticking` | el jefe no tiene el efecto |
| `dot.agony.remains<2`, `remains<2` | al efecto le quedan menos de 2 s |
| `refreshable` | le queda menos del 30 % de lo que dura |
| `mana.pct<20`, `health.pct>50` | tu maná o tu vida |
| `target.health.pct<25`, `target.time_to_die>10` | vida del jefe y lo que le queda |
| `level<30` | tu nivel |
| `buff.nightfall.up`, `buff.x.down` | tienes / no tienes el efecto |
| `talent.wrack.enabled`, `!talent.x` | tienes / no tienes el talento (si está en los talentos de la rotación) |
| `a` o `b` (con `\|`) | dos reglas seguidas del mismo hechizo |
| `call_action_list`, `run_action_list` | se meten ahí las acciones de esa lista |
| `active_enemies>2` | nunca: Analista juzga contra un jefe solo (así se descartan las listas de varios enemigos) |

- **Hechizos:** se reconocen por su nombre en SimulationCraft: la clave del hechizo en minúsculas con guiones bajos (`shadowBolt` = `shadow_bolt`) o los nombres de su campo `simc` (`"agony": "simc": ["curse_of_agony"]`).
- **Lo que no tiene equivalente** (talentos que no están en la rotación, variables, hechizos que no están en ella, condiciones sobre el efecto de otro hechizo) no se pierde: la regla queda **desactivada**, con la línea original y el motivo en su nota, para arreglarla en el editor.
- **Se omite** lo que no es un hechizo (`auto_attack`, `potion`, `use_items`...) y la lista de antes de la pelea (`precombat`).

Las listas de serie de SimulationCraft son de retail: sirven de punto de partida, pero lo que de verdad encaja con Forever es lo que escriba o adapte la gente que juega ahí.

El importador está en [`Analyzer/src/simc/`](Analyzer/src/simc): `apl.js` lee las listas, `expr.js` las condiciones, `values.js` y `convert.js` las traducen y `import.js` lo junta.

### El archivo

El editor guarda cada rotación siempre igual: una regla o un hechizo por línea y los comentarios de la cabecera, que explican cómo se escribe. También se puede editar a mano; con la aplicación abierta se vuelve a analizar solo al guardar. En resumen:

```jsonc
{
  "name": "Bruja aflicción", "class": "WARLOCK",
  "spells": {   // hechizos por ID (todos los rangos); duración del efecto si la tiene
    "corruption": { "name": "Corrupción", "ids": [172, 6222, 6223], "duration": 18 },
    "shadowBolt": { "name": "Descarga de las Sombras", "ids": [686, 695, 705, 1088] }
  },
  "priority": [  // de arriba abajo: lo que tocaba es la primera regla que se cumple
    { "cast": "corruption", "group": "debuffs", "when": { "remainsBelow": 1, "timeToDieAbove": 9 },
      "why": "Renueva Corrupción en cuanto caiga." },
    { "cast": "shadowBolt", "when": { "manaAbove": 10 }, "why": "Relleno." }
  ]
}
```

- **Condiciones** (`when`): `remainsBelow`, `remainsAbove`, `missing`, `buff`, `noBuff`, `manaBelow`, `manaAbove`, `healthBelow`, `healthAbove`, `targetHealthBelow`, `targetHealthAbove`, `timeToDieAbove`, `timeToDieBelow`, `levelBelow` y `levelAbove` (tu nivel, del registro), `talent` y `noTalent` (de los de `talents`). Están en [`rotation/conditions.js`](Analyzer/src/rotation/conditions.js), con su nombre y su frase para el editor; añadir una es añadir una entrada.
- **Talentos** (`talents`, opcional): como los efectos, nombre e IDs (el del hechizo del talento). Las condiciones `talent` y `noTalent` los miran; en una visita sin talentos apuntados se dan por buenas.
- **Grupos** (`group`): reglas que valen lo mismo entre sí. Si faltan dos DoTs, da igual cuál pongas primero.
- **Desactivar:** `"off": true` deja la regla escrita pero sin usar. `"note"` es una nota para quien edita.
- **Comentarios:** las líneas que empiezan por `//` no cuentan, pero el editor solo conserva los de la cabecera.
- **Errores:** si un archivo está mal escrito, no se usa y el error se dice con su sitio (*"regla 3: la condición "manaBajo" no existe"*) en la consola, en la aplicación y en el chat del juego.

Para que no sea injusto:
- **Hechizos que aún no tienes:** las reglas de hechizos que no has usado en esa visita se saltan.
- **Margen de reacción:** un fallo solo cuenta si lo que tocaba ya tocaba 1 s antes (`REACTION_SECONDS`).
- **Varita:** solo decide el primer disparo de cada tanda. Seguir disparando cuando tocaba otra cosa cuenta una vez.
- **Lo que no se juzga:** las pulsaciones a un objetivo que no es el jefe y los hechizos que no están en la rotación (piedras, pociones, invocar demonio).

La rotación es un modelo: hay momentos en que salirse es lo correcto (moverse, curarse). Por eso cada fallo sale como *mejorable* y no como error seguro.

## El analizador por dentro

1. **Leer** ([`src/log/`](Analyzer/src/log)): cada línea se separa en campos (con cuidado con las comillas y los corchetes) y se convierte en un evento con nombre para cada dato. Forever escribe el formato del registro avanzado de retail (versión 22), con 19 campos de estado de la unidad.
2. **Quién y cuándo** ([`src/model/`](Analyzer/src/model)): el personaje es el jugador con la marca "mío" (el juego se la pone a quien escribe el registro). Sus mascotas, las unidades suyas de tipo mascota o guardián. El registro se parte en visitas y jefes: una visita va desde que se entra en una instancia hasta que se sale, y volver a la misma poco después (tras un wipe, a reparar) sigue siendo la misma visita; otra instancia, más de 15 minutos fuera o matar otra vez un jefe ya muerto empiezan otra. El jefe en sí es la criatura que más daño recibe.
3. **Talentos** ([`src/talents/`](Analyzer/src/talents)): se leen las SavedVariables del addon (un lector pequeño del formato Lua en que las guarda WoW) y a cada visita le tocan los talentos que llevabas a esa hora.
4. **Comprobar** ([`src/checks/`](Analyzer/src/checks)): cada comprobación recibe el contexto de la pelea y devuelve puntos de mejora y estadísticas.
5. **Juntar** ([`src/history.js`](Analyzer/src/history.js)): se juntan las visitas de todos los registros por personaje y se compara cada jefe con las veces anteriores.
6. **Escribir** ([`src/report/`](Analyzer/src/report)): el informe se pasa a Lua y se escribe en `Data\Report.lua`. Se escribe en un temporal y se renombra al final, para que el juego nunca lo lea a medias.

Cada registro ya analizado se guarda en `Analyzer\cache\` y no se vuelve a leer mientras no cambien el registro, el código del analizador, las rotaciones o el historial de talentos ([`src/cache.js`](Analyzer/src/cache.js)).

## El addon por dentro

Usa la librería común [FranLib](https://github.com/fran76yt/FranLib), incrustada en `Libs\FranLib\` (copia: se edita en su repositorio y se copia con su `tools/sync.py`). Lo que FranLib necesita saber de este addon está en `ns.FranLibConfig`, al final de [`Core/Constants.lua`](Core/Constants.lua).

| Archivo | Qué hace |
|---|---|
| [`Core/Constants.lua`](Core/Constants.lua) | Textos, colores e iconos de cada nivel, medidas de la ventana |
| [`Core/Storage.lua`](Core/Storage.lua) | `AnalistaChar`: posición de la ventana, minimapa y la última visita avisada; `AnalistaTalents`: historial de talentos |
| [`Core/TalentsApi.lua`](Core/TalentsApi.lua) | Lee tus talentos del árbol moderno del juego (`C_ClassTalents` / `C_Traits`) |
| [`Core/Talents.lua`](Core/Talents.lua) | Apunta los talentos al entrar y cuando cambian, para el analizador |
| [`Core/Report.lua`](Core/Report.lua) | Lee el informe y elige el personaje que está jugando (por nombre y, si hay dos iguales, por reino) |
| [`Core/Notice.lua`](Core/Notice.lua) | Aviso en el chat de un análisis nuevo, una vez |
| [`Core/Commands.lua`](Core/Commands.lua) | Comandos `/analista` |
| [`UI/Format.lua`](UI/Format.lua) | Números, duraciones, fechas y colores de los niveles |
| [`UI/Scroll.lua`](UI/Scroll.lua) | Zona con barra de desplazamiento |
| [`UI/FightList.lua`](UI/FightList.lua) | Lista de visitas y jefes |
| [`UI/FightDetail.lua`](UI/FightDetail.lua) | Detalle de un jefe |
| [`UI/ReportWindow.lua`](UI/ReportWindow.lua) | La ventana: lista, detalle y qué hacer si aún no hay informe |
| [`UI/Minimap.lua`](UI/Minimap.lua) | El botón del minimapa |

## Añadir una clase o una comprobación

- **Una rotación:** un `.json` en [`Rotations/`](Rotations) (ver [Rotaciones](#rotaciones)). La de cada visita se elige por la clase del personaje y, si hay varias, por la que más hechizos comparte con lo que usó.
- **Una clase:** un archivo de datos en [`Analyzer/src/classes/`](Analyzer/src/classes) como [`warlock.js`](Analyzer/src/classes/warlock.js): los hechizos que la identifican, los efectos que hay que mantener, los canalizados, cómo recupera recurso y los consejos. Se añade a la lista de [`classes/index.js`](Analyzer/src/classes/index.js). Los hechizos van por ID con todos sus rangos, porque el nombre cambia con el idioma.
- **Una comprobación:** un módulo en [`Analyzer/src/checks/`](Analyzer/src/checks) con `id`, `applies(ctx)` y `run(ctx)`, añadido a [`checks/index.js`](Analyzer/src/checks/index.js). Si una comprobación falla, no tumba el análisis: sale como un dato con el error.

## Pruebas

```bash
cd Analyzer
npm test        # el analizador (node:test, sin dependencias)

cd ../tests
npm install     # la primera vez: fengari, un Lua escrito en JavaScript
npm test        # el addon
```

Las pruebas del analizador no usan registros reales, que llevan nombres de otros jugadores. Construyen registros inventados con [`test/helpers/log.js`](Analyzer/test/helpers/log.js), en el mismo formato que Forever. Las del addon ponen un informe inventado. Ojo: las del addon corren en Lua 5.3 y WoW usa Lua 5.1. Nada sustituye a probarlo en el juego.

La aplicación no tiene pruebas automáticas, pero lo que decide el editor de rotaciones (comprobar, guardar, importar de SimulationCraft, probar) lo hace el analizador, y eso sí está probado ([`simc.test.js`](Analyzer/test/simc.test.js), [`tool.test.js`](Analyzer/test/tool.test.js)).

## Estructura

```
Analista/
├── Analista.toc                  metadatos y orden de carga
├── Analista.exe                  la aplicación de la bandeja (se compila con App/build.cmd)
├── Analizar.cmd                      sin la aplicación: analiza y sigue mirando en una consola
├── Libs/FranLib/                     librería común (copia de FranLib: no se edita aquí)
├── Core/                             constantes, datos guardados, informe, talentos, aviso, comandos
├── UI/                               ventana, lista, detalle, minimapa
├── Data/Report.lua                   el informe (lo escribe el analizador; no se sube)
├── Rotations/                        rotaciones editables (una por clase y especialización;
│                                     Backups/ son las copias que hace el editor, no se suben)
├── tests/                            pruebas del addon
├── App/                              la aplicación de escritorio
│   ├── build.cmd                     compila Analista.exe
│   ├── Analista.ico              icono (y Analista-paused.ico, en gris)
│   ├── branding/                     make_icon.py: dibuja los iconos
│   └── src/                          el código, en C#: la bandeja y el editor de rotaciones
└── Analyzer/
    ├── package.json                  npm run analyze | watch | test
    ├── src/
    │   ├── cli.js                    punto de entrada
    │   ├── tool.js                   órdenes para el editor de rotaciones (tool/)
    │   ├── config.js                 rutas y umbrales
    │   ├── analyze.js                un registro: visitas, jefes y comprobaciones
    │   ├── history.js                juntar registros y comparar con otras veces
    │   ├── cache.js                  no repetir registros ya analizados
    │   ├── log/                      leer el registro (campos, horas, eventos)
    │   ├── model/                    personaje, mascotas, visitas, jefes, contexto
    │   ├── classes/                  datos de cada clase
    │   ├── rotation/                 rotaciones: leerlas, escribirlas, estado de cada momento y qué tocaba
    │   ├── simc/                     importar listas de SimulationCraft
    │   ├── talents/                  los talentos que apunta el addon (SavedVariables)
    │   ├── checks/                   una comprobación por archivo
    │   ├── locale/                   textos del juego (motivos de fallo)
    │   ├── report/                   el informe en Lua y el resumen de la consola
    │   └── util/                     intervalos de tiempo, textos, niveles
    └── test/                         pruebas del analizador
```
