import amqp from 'amqplib/callback_api'
import { RABITURL } from '@environment'

export const sendToQueue = (queue, message) => {
  try {

    if (!queue) throw new Error('No se ha definido la cola');
    if (!message) throw new Error('No se ha definido el mensaje');
    if (typeof message !== 'string') throw new Error('El mensaje debe ser un string');
    if (!RABITURL) throw new Error('No se ha definido la url de rabit');

    amqp.connect(RABITURL, (error0, connection) => {
      if (error0) throw error0
      connection.createChannel((error1, channel) => {
        if (error1) throw error1
        channel.assertQueue(queue, { durable: false })
        channel.sendToQueue(queue, Buffer.from(message))
      })
      setTimeout(function () {
        connection.close()
      }, 500)
      return true;
    });
  } catch (e) {
    return false;
  }
};
