const EventEmitter = require('events');

class AppointmentEmitter extends EventEmitter {}

const appointmentEvents = new AppointmentEmitter();

module.exports = appointmentEvents;
