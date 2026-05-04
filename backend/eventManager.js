const Event = require("./models/Event");

// CREATE EVENT
async function createEvent(userId, data) {
  const seats = Object.fromEntries(
    Array.from({ length: data.totalSeats || 50 }, (_, i) => [
      i + 1,
      "available"
    ])
  );

  const event = await Event.create({
    ...data,
    createdBy: userId,
    seats,
    tickets: {},
    blockchain: [],
    createdAt: Date.now()
  });

  return event;
}

// GET ALL
async function getAllEvents() {
  return await Event.find();
}

// GET MINE
async function getMyEvents(userId) {
  return await Event.find({ createdBy: userId });
}

// GET ONE
async function getEvent(id) {
  return await Event.findById(id);
}

// DELETE
async function deleteEvent(userId, id) {
  const event = await Event.findById(id);

  if (!event) throw new Error("Not found");
  if (event.createdBy !== userId.toString()) throw new Error("Unauthorized");

  await Event.findByIdAndDelete(id);
}

// BUY TICKET
async function buyTicket(userId, eventId, seat, owner) {
  const event = await Event.findById(eventId);

  if (!event) throw new Error("Event not found");
  if (!event.seats) event.seats = {};

  if (event.seats[seat] !== "available") {
    throw new Error("Seat not available");
  }

  const ticketId = Date.now().toString();

  const ticket = {
    id: ticketId,
    seat,
    owner,
    userId,
    status: "sold",
    purchaseDate: Date.now()
  };

  event.seats[seat] = "sold";

  if (!event.tickets) event.tickets = {};
  event.tickets[ticketId] = ticket;

  event.blockchain.push({
    index: event.blockchain.length + 1,
    timestamp: Date.now(),
    action: "BUY",
    data: ticket,
    hash: Math.random().toString(36).substring(2)
  });

  event.markModified("seats");
  event.markModified("tickets");
  event.markModified("blockchain");

  await event.save();

  return ticket;
}
async function validateTicket(userId, eventId, ticketId) {
  const event = await Event.findById(eventId);
  if (!event) throw new Error("Event not found");

  const ticket = event.tickets?.[ticketId];
  if (!ticket) throw new Error("Ticket not found");

  ticket.status = "validated";

  event.blockchain.push({
    index: event.blockchain.length + 1,
    timestamp: Date.now(),
    action: "VALIDATE",
    data: ticket,
    hash: Math.random().toString(36).substring(2)
  });

  event.markModified("tickets");
  event.markModified("blockchain");

  await event.save();

  return ticket;
}

async function cancelTicket(userId, eventId, ticketId) {
  const event = await Event.findById(eventId);
  if (!event) throw new Error("Event not found");

  const ticket = event.tickets?.[ticketId];
  if (!ticket) throw new Error("Ticket not found");

  if (ticket.userId !== userId) {
    throw new Error("Unauthorized");
  }

  ticket.status = "cancelled";

  if (event.seats?.[ticket.seat]) {
    event.seats[ticket.seat] = "available";
  }

  event.blockchain.push({
    index: event.blockchain.length + 1,
    timestamp: Date.now(),
    action: "CANCEL",
    data: ticket,
    hash: Math.random().toString(36).substring(2)
  });

  event.markModified("tickets");
  event.markModified("seats");
  event.markModified("blockchain");

  await event.save();

  return ticket;
}

async function renameTicket(userId, eventId, ticketId, newOwner) {
  const event = await Event.findById(eventId);
  if (!event) throw new Error("Event not found");

  const ticket = event.tickets?.[ticketId];
  if (!ticket) throw new Error("Ticket not found");

  if (ticket.userId !== userId) {
    throw new Error("Unauthorized");
  }

  ticket.owner = newOwner;

  event.blockchain.push({
    index: event.blockchain.length + 1,
    timestamp: Date.now(),
    action: "RENAME",
    data: ticket,
    hash: Math.random().toString(36).substring(2)
  });

  event.markModified("tickets");
  event.markModified("blockchain");

  await event.save();

  return ticket;
}

async function getBlockchain(eventId) {
  const event = await Event.findById(eventId);
  if (!event) throw new Error("Event not found");

  return event.blockchain;
}

module.exports = {
  createEvent,
  getAllEvents,
  getMyEvents,
  getEvent,
  deleteEvent,
  buyTicket,
  validateTicket,
  cancelTicket,
  renameTicket,
  getBlockchain
};