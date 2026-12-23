# TURN: el respaldo cuando dos redes no se conectan

Los dispositivos se conectan directo entre sí. Algunas redes, sobre todo las de datos móviles, no lo permiten: ahí hace falta un servidor TURN que pase los mensajes de uno a otro. Van cifrados: el proveedor no ve la partida.

Sin TURN la app funciona igual entre redes que se dejan conectar. Conviene probar primero así, y sumar uno si alguien no puede entrar.

## Opciones gratis (revisadas el 23/12/2026)

| Proveedor | Gratis por mes | ¿Tarjeta? | Al pasarse | Notas |
| --- | --- | --- | --- | --- |
| [Metered](https://www.metered.ca/stun-turn), plan gratis | 500 MB | No, lo dice su página | No lo aclara | **Recomendado.** Puertos 80 y 443, que casi ninguna red bloquea. Su clave para pedir credenciales está pensada para usarse en una página |
| [Open Relay](https://www.metered.ca/tools/openrelay/), también de Metered | 20 GB | No lo aclara; [un usuario](https://itch.io/t/6165128/free-turn-servers) dice que esa cuota pide tarjeta | No lo aclara | Se configura igual que Metered |
| [ExpressTURN](https://www.expressturn.com/) | 1.000 GB | No lo aclara; [otros proyectos](https://github.com/ShahezCreates/natter/pull/15) dicen que no | No lo aclara | Solo el puerto 3478, que algunas redes bloquean. Usuario y contraseña fijos |
| [Xirsys](https://xirsys.com/pricing/) | 500 MB | No lo aclara | Se corta, no cobra | Las credenciales se piden desde un servidor propio: con esta app no se puede directo |
| [Cloudflare](https://developers.cloudflare.com/realtime/turn/) | 1.000 GB | Sí, según [su foro](https://community.cloudflare.com/t/no-cc-turn-free-tier/846152) | Cobra US$0,05 por GB | Descartado |

**¿Alcanzan 500 MB?** En una simulación de 6 jugadores, cada jugada mandó unos 20 KB en total. Una partida de 700 jugadas son unos 14 MB, o 28 MB si el proveedor cuenta entrada y salida y todos pasan por el TURN. Lo normal es que lo use uno o dos.

## Configurarlo

`VITE_TURN` admite dos formas:

- **Una dirección `https://`** que contesta la lista de servidores, sola o dentro de `iceServers` (Metered, Open Relay o un servidor propio).
- **La lista en JSON**, si el proveedor da usuario y contraseña fijos (ExpressTURN).

### Metered

1. Crear la cuenta en metered.ca con el plan gratis. Si en algún paso pide una tarjeta, no seguir.
2. En el panel, crear una credencial TURN. Copiar su **API Key**. No es la **Secret Key**: esa no se usa y no se comparte.
3. Armar la dirección, con el nombre que se eligió para la app:

   ```text
   https://NOMBRE.metered.live/api/v1/turn/credentials?apiKey=API_KEY
   ```

### ExpressTURN

Copiar servidor, usuario y contraseña del panel en una sola línea:

```json
[{"urls":["turn:SERVIDOR:3478","turn:SERVIDOR:3478?transport=tcp"],"username":"USUARIO","credential":"CONTRASEÑA"}]
```

### Ponerlo en la app publicada

1. En GitHub, en el repo: **Settings → Secrets and variables → Actions → New repository secret**.
2. Nombre `TURN`; valor, la dirección o la lista de arriba.
3. **Actions → CI y publicación → Run workflow**, para publicar de nuevo.

Ese dato no queda en el repo, pero **sí dentro de la app publicada**: quien la abra puede encontrarlo y gastar la cuota. Sin tarjeta cargada no hay qué cobrar. Si pasa, se borra la credencial en el panel y se crea otra.

### Comprobar que anda

En la PC, crear `.env.local` en la raíz del proyecto (git lo ignora) con una línea `VITE_TURN=` seguida de la dirección o de la lista. Después, uno por vez:

```powershell
npm run build
```

```powershell
$env:PEER_REAL=1; $env:TURN_REAL=1; npx playwright test turn; Remove-Item Env:PEER_REAL, Env:TURN_REAL
```

La prueba prohíbe la conexión directa: si pasa, los mensajes fueron por el TURN.
