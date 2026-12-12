# Derechos de petición para conseguir datos por barrio

Estas cartas piden a cada alcaldía los delitos por barrio o comuna en archivo CSV o Excel.
Son gratis, no necesitas abogado y la ley obliga a responder.

| Ciudad | Archivo | A quién va dirigida |
|---|---|---|
| Medellín | [medellin.md](medellin.md) | Secretaría de Seguridad y Convivencia (SISC) |
| Cali | [cali.md](cali.md) | Secretaría de Seguridad y Justicia |
| Barranquilla | [barranquilla.md](barranquilla.md) | Secretaría Distrital de Seguridad y Convivencia Ciudadana |
| Cartagena | [cartagena.md](cartagena.md) | Secretaría del Interior y Convivencia Ciudadana |
| Santa Marta | [santa-marta.md](santa-marta.md) | Secretaría de Seguridad y Convivencia Ciudadana |

## Cómo enviarlas

1. Abre la carta y reemplaza todo lo que está **[ENTRE CORCHETES]**: fecha, nombre, cédula,
   correo, dirección y teléfono. Borra la primera línea (el comentario).
2. Revisa en la página de la alcaldía el **nombre exacto de la secretaría**. A veces cambia
   con cada gobierno. Si no coincide, cambia el destinatario. La carta también pide que la
   remitan a quien corresponda (petición tercera).
3. Envíala por el canal oficial de **PQRSD** de cada alcaldía (busca en Google
   "PQRSD Alcaldía de [ciudad]"). Casi todas tienen un formulario web donde pegas el texto
   o adjuntas un PDF. También sirve el correo de "atención al ciudadano" o
   "notificaciones judiciales" que aparece en el pie de página de su sitio web.
4. **Guarda el número de radicado** que te dan. Lo necesitas para cualquier reclamo.

Para convertir la carta en PDF: ábrela en VS Code, presiona `Ctrl+Shift+V` para verla
bonita, copia el texto a Word o Google Docs y descárgalo como PDF.

## Plazos

- Tienen **10 días hábiles** para responder una petición de información (Ley 1755 de 2015, art. 14).
- Si necesitan más tiempo, deben avisarte antes de que se venza el plazo y decirte la nueva
  fecha, que no puede pasar del doble del plazo inicial.

## Si no responden o niegan la información

1. **No responden a tiempo:** envía una carta corta "de insistencia" citando el número de
   radicado y la fecha en que venció el plazo.
2. **Siguen sin responder:** puedes presentar una **acción de tutela** por violación del
   derecho de petición. Es gratis y sin abogado, ante cualquier juez.
3. **Niegan por "reserva":** pueden negar solo con una ley que lo diga expresamente. Puedes
   presentar el **recurso de reposición** (Ley 1712 de 2014, art. 27) dentro de los 3 días
   hábiles siguientes. Si lo vuelven a negar, la entidad debe enviar el caso a un juez.
   Pedir datos sin nombres ni direcciones exactas, como hacen estas cartas, hace muy difícil
   negarlos.

## Cuando lleguen los datos

Guárdalos en `data/raw/` y avísame. Se agregan a `etl/ciudades.py` igual que Bucaramanga.
Si los datos no vienen en un formato fácil, los revisamos para ver cómo usarlos.

> Esto es una guía práctica, no asesoría legal. Si una entidad niega la información, una
> consultorio jurídico universitario puede ayudarte gratis.
