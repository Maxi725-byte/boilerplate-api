import os from 'os';
import axios from 'axios';
import { SLACK } from "@environment";

const getLocalIPAddress = () => {
  const interfaces = os.networkInterfaces();
  for (const interfaceName of Object.keys(interfaces)) {
    for (const iface of interfaces[interfaceName]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return null; // Si no se encuentra una dirección IP válida
};

// hacer un post a hook de slack para notificar que en el servicio ocurrio un error
export const slackHook = async ({ funcion, payload, channel = SLACK.MONITOREO }) => {
  const data = {
    "host": getLocalIPAddress(),
    "fecha": new Date().toLocaleString('es-MX').replace(' ', 'T'),
    "nombre": funcion,
    "puerto": "5008",
    "estatus": JSON.stringify(payload, null, 2), // Convertir el data a una cadena JSON
    "servicio": "boilerplate-api",
  };
  try {
    await axios.post(channel, data);
  } catch (error) {
    console.error(error);
  }
};
