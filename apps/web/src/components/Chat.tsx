import { useEffect, useRef, useState } from "react";
import { Board } from "../../../api/src/services/desk";
import { Send } from "./DeskUi";
import { Mic, SendHorizontal } from "lucide-react";
const Speech =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
export function Chat({ d, send, who }: { d: Board; send: Send; who: string }) {
  const contacts = [
    { id: "office", name: "Company admin" },
    ...(d.contacts || []),
  ].filter((x) => x.id !== who);
  const messages = (d.messages || []).filter(
    (x) => x.from === who || x.to === who,
  );
  const [to, choose] = useState(
      messages.filter((x) => x.to === who).at(-1)?.from ||
        contacts[0]?.id ||
        "",
    ),
    [text, write] = useState(""),
    [state, set] = useState(""),
    [seconds, tick] = useState(0),
    [auto, enable] = useState(false),
    [note, report] = useState("");
  const recorder = useRef<MediaRecorder>(),
    recognizer = useRef<any>(),
    timer = useRef<number>(),
    run = useRef(0),
    last = useRef(messages.filter((x) => x.to === who).at(-1)?.id),
    latest = useRef(send),
    held = useRef(false);
  latest.current = send;
  const contact = (id: string) =>
    contacts.find((p) => p.id === id)?.name || "Colleague";
  function stop(discard = false, silent = false) {
    run.current++;
    clearInterval(timer.current);
    recognizer.current?.abort();
    recognizer.current = null;
    const r = recorder.current;
    if (r) {
      if (discard) r.onstop = null;
      if (r.state !== "inactive") r.stop();
      r.stream.getTracks().forEach((t) => t.stop());
      recorder.current = undefined;
    }
    if (auto) window.speechSynthesis?.cancel();
    set("");
    tick(0);
    if (discard && !silent) report("Reply cancelled");
  }
  useEffect(
    () => () => {
      stop(true, true);
    },
    [],
  );
  function speak(line: string, done = () => {}) {
    const u = new SpeechSynthesisUtterance(line);
    u.lang = "en-IN";
    u.onend = done;
    u.onerror = () => {
      report("Speech unavailable. Use hold to talk.");
      stop(true);
    };
    speechSynthesis.speak(u);
  }
  function listen(person: string, recording: boolean, token: number) {
    if (run.current !== token) return;
    const rec = new Speech();
    recognizer.current = rec;
    rec.lang = "en-IN";
    rec.continuous = recording;
    rec.interimResults = false;
    rec.onresult = (e: any) => {
      if (run.current !== token) return;
      const word = e.results[e.results.length - 1][0].transcript
        .trim()
        .toLowerCase()
        .replace(/[.?!]+$/, "");
      if (/\b(cancel|later)$/.test(word)) stop(true);
      else if (recording && /\bover$/.test(word)) stop();
      else if (!recording && /^(yes|reply|yes please)$/.test(word)) {
        run.current++;
        clearInterval(timer.current);
        rec.abort();
        const id = run.current;
        speak("Recording", () => {
          if (run.current === id) start(person, true);
        });
      }
    };
    rec.onend = () => {
      if (token === run.current) {
        stop(true);
        report("No clear command. Nothing sent.");
      }
    };
    try {
      rec.start();
    } catch {
      stop(true);
    }
  }
  function prompt(person: string, body: string) {
    const token = ++run.current;
    choose(person);
    set("Do you want to reply?");
    report("Say Yes or Later");
    speak(
      contact(person) +
        " says. " +
        (body || "New voice note") +
        ". Do you want to reply?",
      () => listen(person, false, token),
    );
    timer.current = window.setTimeout(() => {
      if (token === run.current) stop(true);
    }, 35000);
  }
  useEffect(() => {
    const target = document.querySelector(".threads");
    if (target) target.scrollTop = target.scrollHeight;
  }, [to, messages.length]);
  const recent = messages.filter((x) => x.to === who).at(-1);
  useEffect(() => {
    if (recent && last.current !== recent.id && !state) {
      last.current = recent.id;
      if (auto && !document.hidden) prompt(recent.from, recent.text);
      else {
        choose(recent.from);
        report("New message from " + contact(recent.from));
      }
    }
  }, [recent?.id, state, auto]);
  async function start(person: string, voice = false) {
    if (!person || recorder.current) return;
    const token = ++run.current;
    set("Starting microphone");
    report("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== run.current || (!voice && !held.current)) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const parts: Blob[] = [];
      let r: MediaRecorder;
      try {
        r = new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
      } catch (e) {
        stream.getTracks().forEach((t) => t.stop());
        throw e;
      }
      recorder.current = r;
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        const blob = new Blob(parts, { type: r.mimeType.split(";")[0] });
        if (blob.size < 300 || blob.size > 330000) {
          report("Recording too short or large. Please try again.");
          return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
          if (
            await latest.current({
              kind: "chat",
              to: person,
              as: who,
              text: "",
              audio: reader.result,
            })
          ) {
            report("Sent to " + contact(person));
            if (voice) speak("Sent to " + contact(person));
          } else report("Message was not sent. Please retry.");
        };
        reader.readAsDataURL(blob);
      };
      r.start();
      set(voice ? "Say “Over” to send" : "Recording");
      tick(0);
      let n = 0;
      timer.current = window.setInterval(() => {
        tick(++n);
        if (n >= 60) {
          stop(true);
          report("Time limit reached. Nothing sent.");
        }
      }, 1000);
      if (voice) listen(person, true, token);
    } catch {
      stop(true);
      report("Microphone unavailable. Check permissions.");
    }
  }
  return (
    <section className="sheet pad stack chat">
      <div className="row wrap">
        <select
          aria-label="Conversation"
          disabled={!!state}
          value={to}
          onChange={(e) => choose(e.target.value)}
        >
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={auto}
            disabled={!Speech || !window.speechSynthesis}
            onChange={(e) => {
              stop(true);
              enable(e.target.checked);
              report("");
              if (e.target.checked) speak("Hands free on");
            }}
          />{" "}
          Hands-free
        </label>
      </div>
      <small>
        {Speech
          ? "Opt in to hear incoming text aloud. Speech recognition may use your browser’s online service. Keep this chat open."
          : "Voice commands unavailable here. Use the microphone button."}
      </small>
      <div className="threads">
        {messages
          .filter((x) => x.from === to || x.to === to)
          .slice(-40)
          .map((x) => (
            <div key={x.id} className={x.from === who ? "mine" : "theirs"}>
              {x.text}
              {x.audio && <audio controls src={x.audio} />}
              <small>{x.at.replace("T", " ")}</small>
            </div>
          ))}
      </div>
      {state ? (
        <div className="voice stack">
          <small>Replying to {contact(to)}</small>
          <h1>{state}</h1>
          {recorder.current && <b>00:{String(seconds).padStart(2, "0")}</b>}
          <button className="control" onClick={() => stop(true)}>
            Cancel
          </button>
        </div>
      ) : (
        <form
          className="cluster"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send({ kind: "chat", as: who, to, text })) write("");
          }}
        >
          <input
            className="flex-1"
            placeholder="Type a message"
            required
            value={text}
            onChange={(e) => write(e.target.value)}
          />
          <button disabled={!to} aria-label="Send message" className="primary">
            <SendHorizontal size={18} />
          </button>
        </form>
      )}
      <button
        className="hold"
        disabled={!to || (!!state && !held.current)}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = true;
          start(to);
        }}
        onPointerUp={() => {
          if (held.current) {
            held.current = false;
            stop();
          }
        }}
        onPointerCancel={() => {
          held.current = false;
          stop(true);
        }}
        onKeyDown={(e) => {
          if (e.key === " " && !e.repeat) {
            held.current = true;
            start(to);
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " ") {
            held.current = false;
            stop();
          }
        }}
      >
        <Mic />
        Hold to talk
      </button>
      {auto && !state && (
        <button
          className="ink"
          onClick={() => prompt(to, "Ready for an update")}
        >
          Test spoken reply
        </button>
      )}
      <p role="status">{note}</p>
    </section>
  );
}
