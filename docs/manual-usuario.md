# Manual de usuario

SGDF Rutas acompaña el reparto del día: el jefe de operaciones **planifica** la ruta, el chofer **entrega y cobra**, y el jefe **cierra** la ruta cuando vuelve el furgón.

| Si eres… | Lee |
|---|---|
| Jefe de operaciones | [Entrar](#entrar), [Ubicar un cliente](#ubicar-un-cliente), [Planificar](#planificar-la-ruta), [Revisar el avance](#revisar-el-avance-y-los-cobros), [Cerrar](#cerrar-la-ruta) |
| Chofer | [Entrar](#entrar), [Mi ruta](#mi-ruta-chofer) |

## Entrar

1. Abre la dirección de la aplicación. En una instalación local es <http://localhost:3000>.
2. Escribe tu **Correo Electrónico** y tu **Contraseña**, y presiona **Iniciar Sesión**.

El jefe llega al **Panel de Control**. El chofer llega directo a **Mi ruta** y no ve otras pantallas.

![Pantalla de ingreso](img/login.png)

---

## Jefe de operaciones

### Ubicar un cliente

Un pedido solo entra en una ruta si su cliente tiene ubicación.

1. Entra a **Clientes** y edita el cliente, o presiona **Nuevo Cliente**.
2. Escribe la dirección con su comuna y guarda. El sistema busca la ubicación.
3. Si el marcador no está en el lugar correcto, arrástralo en **Ubicación en el mapa**, o haz clic en el punto correcto, y guarda.

Completa también el horario de recepción: la ruta lo respeta.

![Ubicación del cliente en el mapa](img/cliente-mapa.png)

### Registrar volumen y peso de un producto

En **Inventario**, al crear o editar un producto, completa **Volumen / Paquete (m³)** y **Peso / Paquete (kg)**. Con esos datos el sistema evita cargar el furgón más allá de su capacidad.

Para obtener el volumen, multiplica largo × ancho × alto del paquete en metros. Un paquete de 0,50 × 0,20 × 0,20 m ocupa 0,02 m³.

### Planificar la ruta

1. Entra a **Rutas** y elige la fecha.
2. Elige el **Chofer** y el **Punto de origen**.
3. Marca los pedidos, o presiona **Seleccionar todos**.
4. Presiona **Calcular ruta óptima**. Verás el mapa, el orden de visita, la distancia, la duración, la carga y el combustible estimado.
5. Revisa los avisos y presiona **Guardar y asignar al chofer**.

| Aviso | Qué significa |
|---|---|
| **Sin ubicación** | Al cliente le falta la ubicación. Corrígela en **Clientes** y vuelve a calcular |
| **pedido(s) no se asignaron** | No caben en el furgón o su horario no se alcanza. Déjalos para otra ruta |
| **Ruta simulada (respaldo local)** | No se pudo usar el servicio de mapas. La ruta sirve, pero la distancia es en línea recta y los horarios no están garantizados |
| **Algún producto no tiene volumen o peso** | La carga real puede ser mayor que la calculada |

Cada chofer y cada vehículo tienen una sola ruta por día.

![Ruta calculada](img/planificar.png)

### Revisar el avance y los cobros

En **Rutas**, elige la fecha y presiona la ruta en la lista. Verás:
- cuántas entregas están hechas, fallidas y pendientes;
- **Cobros de la ruta**: lo cobrado en efectivo, en transferencia y lo pendiente;
- cada parada con su estado, su motivo y su cobro.

### Cerrar la ruta

Se hace una vez por ruta, cuando el furgón vuelve y todas las paradas están marcadas.

1. En **Rutas**, abre la ruta y baja a **Cierre de la ruta**.
2. Cuenta el dinero y escríbelo en **Efectivo recibido ($)**. Si no hubo, escribe 0.
3. Escribe los **Kilómetros reales** y los **Litros de combustible**.
4. El sistema compara la caja en el momento: «La caja cuadra», «Faltan…» o «Sobran…». Si no cuadra, explica el motivo en **Observación**; es obligatorio.
5. Presiona **Cerrar ruta**, revisa los datos y presiona **Confirmar cierre**.

> **El cierre no se puede deshacer.** Revisa los valores antes de confirmar. Si detectas un error después, avisa a quien administra el sistema.

La ruta queda como **Ruta cerrada** y muestra la diferencia de caja, la distancia, el combustible y el costo planificados contra los reales, las entregas logradas y qué porcentaje de las paradas siguió el orden planificado. Un «—» indica que la ruta no tenía ese dato planificado.

![Ruta cerrada con la caja cuadrada](img/cierre.png)

### Pedidos

Un pedido tiene tres estados: **pendiente**, **entregado** y **anulado**. Cuando el chofer marca una entrega, el pedido queda entregado sin que la oficina haga nada. Un pedido entregado ya no se puede anular.

---

## Mi ruta (chofer)

Funciona en el teléfono. Muestra tus paradas de hoy en orden; la siguiente aparece destacada.

En cada parada:
- **Navegar** abre Google Maps con el destino.
- **Llamar** marca el teléfono del cliente.
- **Por cobrar** indica el saldo de ese pedido.

### Entregar

1. Presiona **Entregado**.
2. Si hay saldo, elige cómo pagó el cliente:
   - **Efectivo:** confirma el monto. Puede ser menor si pagó una parte.
   - **Transferencia:** escribe también el número de operación o comprobante.
   - **Sin cobro:** el cliente no pagó en la entrega.
3. Presiona **Confirmar entrega**.

### Si no se pudo entregar

1. Presiona **No entregado**.
2. Elige el motivo. Si eliges **Otro**, descríbelo.
3. Presiona **Guardar**.

> Una parada marcada no se puede cambiar. Si te equivocas, avisa al jefe de operaciones.

Al terminar, entrega el efectivo al jefe para que cierre la ruta.

![Mi ruta en el teléfono](img/mi-ruta.png)

---

## Mensajes y qué hacer

| Mensaje | Qué hacer |
|---|---|
| **No se pudo guardar. Revisa tu conexión e intenta de nuevo** | No se guardó nada. Cuando vuelva la señal, repite la acción |
| **Esta parada ya fue marcada…** | La entrega ya estaba registrada. No hay que repetirla ni cobrar de nuevo |
| **El monto supera el saldo por cobrar** | Corrige el monto: no puede ser mayor que lo que debe ese pedido |
| **Indica la referencia de la transferencia** | Escribe el número de operación |
| **El pedido fue anulado por la oficina** | No entregues. Márcalo como **No entregado** |
| **No tienes ruta asignada para hoy** | El jefe todavía no guardó tu ruta |
| **Ese chofer ya tiene una ruta para esa fecha** | Elige otro chofer u otra fecha |
| **La ruta fue modificada** | Vuelve a calcular la ruta y guárdala |
| **Quedan … paradas sin marcar** | El chofer debe marcar todas sus paradas antes del cierre |
| **La caja no cuadra; escribe una observación** | Vuelve a contar el efectivo. Si la diferencia sigue, explícala |
| **Esta ruta ya fue cerrada** | Otra persona la cerró antes. Recarga la página para ver el resultado |
| **No se pudo cerrar la ruta…** | Recarga la página: si la ruta sigue abierta, intenta de nuevo |

Si el problema continúa, anota el mensaje y la hora, y avisa a quien administra el sistema. Los pasos para resolverlo están en la [guía de operación](operacion.md).
