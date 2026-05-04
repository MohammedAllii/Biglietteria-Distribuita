const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const connectDB = require("./config/db");

const crypto = require("node:crypto");

if (!globalThis.crypto) {
  globalThis.crypto = crypto.webcrypto;
}

const {
  authenticate,
  authorizeRole,
  register,
  login,
  verifyToken
} = require("./auth");

const {
  createEvent,
  getAllEvents,
  getEvent,
  deleteEvent,
  buyTicket,
  getMyEvents,
  validateTicket,
  cancelTicket,
  renameTicket,
  getBlockchain
} = require("./eventManager");

connectDB();

const app = express();
app.use(express.json());
app.use(cors());

// ===================== AUTH =====================
app.post("/api/register", register);
app.post("/api/login", login);

app.get("/api/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

// ===================== EVENTS =====================
app.get("/api/events", authenticate, async (req, res) => {
  res.json(await getAllEvents());
});

app.post(
  "/api/events",
  authenticate,
  authorizeRole("proprietario"),
  async (req, res) => {
    try {
      const event = await createEvent(req.user.userId, req.body);

      // 🔥 REAL TIME BROADCAST
      const io = req.app.get("io");

      io.emit("eventCreated", event);   
      io.emit("eventUpdate");           

      res.json(event);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

app.get("/api/events/:id", authenticate, async (req, res) => {
  const event = await getEvent(req.params.id);
  if (!event) return res.status(404).json({ message: "Not found" });
  res.json(event);
});

app.get("/api/events/mine", authenticate, async (req, res) => {
  res.json(await getMyEvents(req.user.userId));
});

app.delete("/api/events/:id", authenticate, async (req, res) => {
  try {
    await deleteEvent(req.user.userId, req.params.id);

    const io = req.app.get("io");
    io.emit("eventUpdate");

    res.json({ message: "Deleted" });
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

// ===================== BUY TICKET =====================
app.post(
  "/api/events/:id/buy",
  authenticate,
  authorizeRole("cliente"),
  async (req, res) => {
    const { seat, owner } = req.body;

    const ticket = await buyTicket(
      req.user.userId,
      req.params.id,
      seat,
      owner
    );

    // 🔥 REAL TIME UPDATE
    const io = req.app.get("io");
    io.emit("ticketUpdate");
    io.emit("updateSeats");

    res.json(ticket);
  }
);

// ===================== SEATS =====================
app.get("/api/events/:id/seats", authenticate, async (req, res) => {
  const event = await getEvent(req.params.id);
  if (!event) return res.status(404).json({ message: "Event not found" });

  let seats = event.seats;

  if (seats && typeof seats.get === "function") {
    const obj = {};
    for (let [k, v] of seats.entries()) obj[k] = v;
    seats = obj;
  }

  res.json(seats || {});
});

// ===================== TICKETS =====================
app.get("/api/events/:id/tickets", authenticate, async (req, res) => {
  const event = await getEvent(req.params.id);
  if (!event) return res.status(404).json({ message: "Event not found" });

  let result = {};
  const isOwner = req.user.role === "proprietario";

  if (event.tickets) {
    const ticketsMap = event.tickets;

    const process = (entries) => {
      for (let [id, ticket] of entries) {
        if (isOwner || ticket.userId === req.user.userId) {
          result[id] = ticket;
        }
      }
    };

    if (typeof ticketsMap.get === "function") {
      process(ticketsMap.entries());
    } else {
      process(Object.entries(ticketsMap));
    }
  }

  res.json(result);
});

// ===================== VALIDATE =====================
app.post("/api/events/:id/validate", authenticate, async (req, res) => {
  try {
    const { ticketId } = req.body;

    const result = await validateTicket(
      req.user.userId,
      req.params.id,
      ticketId
    );

    const io = req.app.get("io");
    io.emit("ticketUpdate");

    res.json(result);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

// ===================== CANCEL =====================
app.post("/api/events/:id/cancel", authenticate, async (req, res) => {
  try {
    const { ticketId } = req.body;

    const result = await cancelTicket(
      req.user.userId,
      req.params.id,
      ticketId
    );

    const io = req.app.get("io");
    io.emit("ticketUpdate");
    io.emit("updateSeats");

    res.json(result);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

// ===================== RENAME =====================
app.put("/api/events/:id/rename", authenticate, async (req, res) => {
  try {
    const { ticketId, newOwner } = req.body;

    const result = await renameTicket(
      req.user.userId,
      req.params.id,
      ticketId,
      newOwner
    );

    const io = req.app.get("io");
    io.emit("ticketUpdate");

    res.json(result);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

// ===================== BLOCKCHAIN =====================
app.get("/api/events/:id/blockchain", authenticate, async (req, res) => {
  try {
    const blockchain = await getBlockchain(req.params.id);
    res.json(blockchain);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

// ===================== SERVER + SOCKET =====================
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

// expose io to routes
app.set("io", io);

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    const user = verifyToken(token);

    socket.user = {
      userId: user.userId,
      username: user.username,
      role: user.role
    };

    next();
  } catch {
    next(new Error("Invalid token"));
  }
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.user.userId);

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.user.userId);
  });
});

const PORT = 5000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server + Socket running on ${PORT}`);
});