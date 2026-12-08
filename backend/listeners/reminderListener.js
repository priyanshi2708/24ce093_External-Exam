const appointmentEvents = require('../events/appointmentEvents');

let isRegistered = false;

function registerReminderListener() {
  if (isRegistered) return;
  isRegistered = true;

  appointmentEvents.on('appointment-booked', async (payload) => {
    try {
      const startTimestamp = new Date().toISOString();
      console.log(
        `[REMINDER] start ${startTimestamp} | appointmentNo=${payload?.appointmentNo} | doctor=${payload?.doctorName} | slot=${payload?.timeSlot}`
      );

      await new Promise((resolve) => setTimeout(resolve, 2000));

      const doneTimestamp = new Date().toISOString();
      console.log(
        `[REMINDER] done ${doneTimestamp} | appointmentNo=${payload?.appointmentNo}`
      );
    } catch (err) {
      console.error('[REMINDER] error:', err.message);
    }
  });
}

module.exports = registerReminderListener;
