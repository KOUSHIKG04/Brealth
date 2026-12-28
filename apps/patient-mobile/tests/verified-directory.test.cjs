const { test } = require("node:test");

const assert = require("node:assert/strict");

const fs = require("node:fs");

const path = require("node:path");

const vm = require("node:vm");

const ts = require("typescript");

test("booking availability reports daily bookings separately from time choices", () => {
  const jsx = (type, props) => ({ type, props });
  const { BookingTimeSection } = load(
    "../src/features/doctors/components/BookingTimeSection.tsx",
    {
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": { View: "View" },
      "@startup/mobile-ui": { AppText: "Text", TimeSlot: "TimeSlot" },
      "./BookSlots.styles": { styles: {} },
    }
  );
  function all(node, result = []) {
    if (Array.isArray(node)) node.forEach((item) => all(item, result));
    else if (node && typeof node === "object") {
      result.push(node);
      all(node.props?.children, result);
    }
    return result;
  }
  const slot = (remaining) => ({
    starts_at: "2026-10-23T09:00:00Z",
    window_id: "slot",
    daily_bookings_remaining: remaining,
  });
  const render = (slots, extra = {}) =>
    all(
      BookingTimeSection({
        dateSlots: slots,
        selectedDate: "2026-10-23",
        timeZone: "Asia/Kolkata",
        setSelectedTime() {},
        ...extra,
      })
    );
  const choices = Array.from({ length: 28 }, (_, i) => ({
    ...slot(8),
    window_id: String(i),
  }));
  let nodes = render(choices);
  assert.ok(nodes.some((node) => node.props?.children === "8 bookings left"));
  assert.equal(nodes.filter((node) => node.type === "TimeSlot").length, 28);
  assert.ok(
    nodes.some(
      (node) => node.props?.children === "Choose any available time below."
    )
  );
  assert.ok(
    render([slot(8)]).some((node) => node.props?.children === "1 booking left")
  );
  assert.equal(
    render(choices, { loading: true }).some(
      (node) => node.props?.children === "8 bookings left"
    ),
    false
  );
  assert.equal(
    render([slot(undefined)]).some((node) =>
      String(node.props?.children).includes("booking left")
    ),
    false
  );
});

function load(file, mocks = {}) {
  const exports = {};
  const absolute = path.resolve(__dirname, file);
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(path.resolve(__dirname, file), "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    {
      exports,
      require: (name) => {
        if (Object.hasOwn(mocks, name)) return mocks[name];
        if (!name.startsWith(".")) return undefined;
        const target = path.resolve(path.dirname(absolute), name);
        const resolved = [target, `${target}.ts`, `${target}.tsx`].find(
          (file) => fs.existsSync(file) && fs.statSync(file).isFile()
        );
        if (!resolved) throw new Error(`Unmocked import: ${name}`);
        return load(path.relative(__dirname, resolved), mocks);
      },
      Intl,
      setTimeout,
      clearTimeout,
    }
  );
  return exports;
}

test("taken in-person times are labelled and the day shows app booking closed", () => {
  const jsx = (type, props) => ({ type, props });
  const { BookingTimeSection } = load(
    "../src/features/doctors/components/BookingTimeSection.tsx",
    {
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": { View: "View" },
      "@startup/mobile-ui": { AppText: "Text", TimeSlot: "TimeSlot" },
      "./BookSlots.styles": { styles: {} },
    }
  );
  function all(node, result = []) {
    if (Array.isArray(node)) node.forEach((item) => all(item, result));
    else if (node && typeof node === "object") {
      result.push(node);
      all(node.props?.children, result);
    }
    return result;
  }
  let chosen = null;
  const render = (dateSlots, dateUnavailable) =>
    all(
      BookingTimeSection({
        dateSlots,
        dateUnavailable,
        selectedDate: "2026-10-23",
        timeZone: "Asia/Kolkata",
        setSelectedTime: (id) => (chosen = id),
      })
    );
  let nodes = render(
    [{ window_id: "open", starts_at: "2026-10-23T04:30:00Z" }],
    [
      {
        window_id: "taken",
        starts_at: "2026-10-23T03:30:00Z",
        status: "booked",
      },
    ]
  );
  const slots = nodes.filter((node) => node.type === "TimeSlot");
  assert.deepEqual(
    slots.map((node) => node.props.caption ?? null),
    ["Booked", null],
    "times stay in order with the taken one labelled"
  );
  assert.equal(slots[0].props.disabled, true);
  assert.equal(slots[0].props.onPress, undefined);
  slots[1].props.onPress();
  assert.equal(chosen, "open");
  // Once the day's app limit is reached the day says so; free times are hidden.
  nodes = render(
    [],
    [
      {
        window_id: "taken",
        starts_at: "2026-10-23T04:30:00Z",
        status: "booked",
      },
      {
        window_id: "free",
        starts_at: "2026-10-23T05:30:00Z",
        status: "closed",
      },
    ]
  );
  assert.ok(
    nodes.some((node) =>
      String(node.props?.children).startsWith("App booking closed")
    )
  );
  assert.deepEqual(
    nodes
      .filter((node) => node.type === "TimeSlot")
      .map((node) => node.props.caption),
    ["Booked"]
  );
});

test("missing fee is not displayed as free", () => {
  const { formatConsultationFee } = load(
    "../src/features/doctors/utils/doctorDisplay.ts",
    { "@startup/contracts": {} }
  );
  assert.equal(formatConsultationFee(null, "INR"), "Fee not published");
  assert.equal(formatConsultationFee("0", "INR"), "₹0");
  assert.equal(formatConsultationFee("25000", "INR"), "₹250");
});

test("symptom aliases target the directory while unrecognized input stays literal", () => {
  const { resolveDoctorSearch } = load(
    "../src/features/doctors/utils/doctorSearch.ts"
  );
  for (const term of [
    "Cold &\nCough",
    " cold  and cough ",
    "Cough & Cold",
    "Fever",
  ]) {
    assert.equal(resolveDoctorSearch(term).specialtyCode, "general_physician");
  }
  for (const term of [
    "Dizziness",
    "dusiness",
    "feeling dizzy",
    "light-headed",
    "head pain",
    "hearing loss",
    "heart racing",
  ]) {
    assert.equal(resolveDoctorSearch(term).specialtyCode, "general_physician");
  }
  assert.equal(resolveDoctorSearch("Vertigo & Balance").query, "Vertigo");
  assert.equal(resolveDoctorSearch("room spinning").query, "Vertigo");
  assert.equal(resolveDoctorSearch("tooth pain").specialtyCode, "dentist");
  assert.equal(
    resolveDoctorSearch("irregular periods").specialtyCode,
    "gynecologist"
  );
  assert.equal(resolveDoctorSearch("Dr. Patel").query, "Dr. Patel");
  assert.equal(resolveDoctorSearch("constructor").query, "constructor");
  assert.deepEqual(Object.keys(resolveDoctorSearch("your symptoms")), []);
});

test("live search resolves symptom aliases in the selected mode and hides stale doctors", async () => {
  const doctor = { doctor_id: "one", doctor_name: "Dr. Patel" };
  let debouncedTerm = "dusiness";
  let search;
  const { useDoctorSearchSuggestions } = load(
    "../src/features/doctors/hooks/useDoctorSearchSuggestions.ts",
    {
      react: { useEffect() {}, useState: () => [debouncedTerm] },
      "@tanstack/react-query": {
        useQuery(options) {
          search = options;
          return { data: [doctor, doctor] };
        },
      },
      "@startup/data-access": { searchPublicPractices: (_, input) => input },
      "../../../services/supabase": { supabase: {} },
    }
  );
  for (const mode of ["clinic", "online", "home"]) {
    const { doctorMatches } = useDoctorSearchSuggestions(
      "dusiness",
      true,
      mode
    );
    assert.equal(doctorMatches.length, 1);
    assert.equal(doctorMatches[0].name, "Dr. Patel");
    assert.equal(search.enabled, true);
    const input = await search.queryFn();
    assert.equal(input.specialtyCode, "general_physician");
    assert.equal(input.serviceMode, mode);
  }
  assert.equal(
    useDoctorSearchSuggestions("Cough", true, "clinic").doctorMatches.length,
    0
  );
  assert.equal(search.enabled, false);
  debouncedTerm = "Cough";
  assert.equal(
    useDoctorSearchSuggestions("Cough", true, "clinic").doctorMatches.length,
    1
  );
  assert.equal((await search.queryFn()).specialtyCode, "general_physician");
  debouncedTerm = "Unknown";
  assert.equal(
    useDoctorSearchSuggestions("Unknown", true, "clinic").doctorMatches.length,
    0
  );
  debouncedTerm = "Patel";
  assert.equal(
    useDoctorSearchSuggestions("Patel", true, "clinic").doctorMatches.length,
    1
  );
  for (const term of ["I can’t breathe", "chest pain", "sudden hearing loss"]) {
    debouncedTerm = term;
    const result = useDoctorSearchSuggestions(term, true, "clinic");
    assert.equal(result.doctorMatches.length, 0);
    assert.equal(result.refresh, undefined);
    assert.equal(search.enabled, false);
  }
});

test("care notices recognize red flags within phrases and prioritize emergency guidance", () => {
  const { getSymptomCareNotice } = load(
    "../src/features/doctors/utils/doctorSearch.ts"
  );
  assert.equal(
    getSymptomCareNotice("Cough, blue lips, and shortness of breath"),
    "emergency"
  );
  assert.equal(getSymptomCareNotice("Dizzy with SLURRED SPEECH"), "emergency");
  assert.equal(getSymptomCareNotice("I can’t breathe"), "emergency");
  assert.equal(getSymptomCareNotice("My speech is slurred"), "emergency");
  assert.equal(
    getSymptomCareNotice("Chest pain and cough"),
    "chestOrBreathing"
  );
  assert.equal(getSymptomCareNotice("Breathing &\nLungs"), "chestOrBreathing");
  assert.equal(
    getSymptomCareNotice("Sudden hearing loss in one ear"),
    "urgent"
  );
  assert.equal(getSymptomCareNotice("Fever in a newborn"), "urgent");
  assert.equal(getSymptomCareNotice("Dizziness"), undefined);
  assert.equal(getSymptomCareNotice("Dr. Strokeley"), undefined);
});

test("crisis searches show help instead of doctors", () => {
  const { careNoticeAllowsDoctors, getSymptomCareNotice } = load(
    "../src/features/doctors/utils/doctorSearch.ts"
  );
  for (const term of [
    "suicidal",
    "Self-harm",
    "I don’t want to live",
    "want to kill myself, chest pain",
  ]) {
    assert.equal(getSymptomCareNotice(term), "crisis");
  }
  assert.equal(getSymptomCareNotice("overdose"), "emergency");
  for (const notice of ["crisis", "emergency", "urgent", undefined]) {
    assert.equal(careNoticeAllowsDoctors(notice), false);
  }
});

test("chest, breathing, and low mood searches can still reach doctors", () => {
  const { careNoticeAllowsDoctors, getSymptomCareNotice, resolveDoctorSearch } =
    load("../src/features/doctors/utils/doctorSearch.ts");
  for (const [term, query] of [
    ["Breathing &\nLungs", "Breathing issue"],
    ["wheezing at night", "Breathing issue"],
    ["Chest pain and cough", "Chest Pain"],
  ]) {
    assert.equal(careNoticeAllowsDoctors(getSymptomCareNotice(term)), true);
    assert.equal(resolveDoctorSearch(term).query, query);
  }
  for (const term of ["depressed", "Depression", "feeling hopeless"]) {
    assert.equal(getSymptomCareNotice(term), "lowMood");
    assert.equal(careNoticeAllowsDoctors("lowMood"), true);
    assert.equal(resolveDoctorSearch(term).specialtyCode, "general_physician");
  }
});

test("care notice dials the right number and offers doctors only when allowed", () => {
  const jsx = (type, props) => ({ type, props });
  const dialled = [];
  const { SymptomCareNotice } = load(
    "../src/features/doctors/components/SymptomCareNotice.tsx",
    {
      react: { useState: (value) => [value, () => {}] },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": {
        View: "View",
        StyleSheet: { create: (styles) => styles },
        Linking: { openURL: async (url) => dialled.push(url) },
      },
      "@startup/mobile-ui": { AppText: "Text", Button: "Button" },
      "@startup/design-tokens": {
        radius: {},
        spacing: {},
        toastTokens: { light: {} },
      },
    }
  );
  const buttons = (props) =>
    SymptomCareNotice(props)
      .props.children.flat()
      .filter((node) => node?.type === "Button");
  const crisis = buttons({ kind: "crisis" });
  crisis.forEach((button) => button.props.onPress());
  assert.equal(dialled.join(), "tel:14416,tel:112");
  assert.equal(buttons({ kind: "urgent" }).length, 0);
  let shown = false;
  const chest = buttons({
    kind: "chestOrBreathing",
    onShowDoctors: () => (shown = true),
  });
  assert.equal(chest.length, 2);
  chest[1].props.onPress();
  assert.equal(shown, true);
});

test("verified practice without a service remains in clinic results only", () => {
  const { uniqueDoctorPractices } = load(
    "../src/features/doctors/utils/doctorSearch.ts"
  );
  const row = {
    practice_id: "practice",
    doctor_id: "doctor",
    service_code: "clinic-unpublished",
    practice_service_id: null,
  };
  assert.equal(uniqueDoctorPractices([row], "clinic").length, 1);
  assert.equal(uniqueDoctorPractices([row], "online").length, 0);
  assert.equal(uniqueDoctorPractices([row], "home").length, 0);
});

test("multiple associations produce one card with a real fee regardless of row order", () => {
  const { uniqueDoctorPractices } = load(
    "../src/features/doctors/utils/doctorSearch.ts"
  );
  const unpublished = {
    doctor_id: "piddi",
    practice_id: "a",
    service_code: "clinic-unpublished",
    fee_minor: null,
    has_available_slots: false,
    distance_meters: 10,
  };
  const published = {
    ...unpublished,
    practice_id: "b",
    service_code: "clinic-service",
    fee_minor: "100000",
    distance_meters: 100,
  };
  for (const rows of [
    [unpublished, published],
    [published, unpublished],
  ]) {
    const result = uniqueDoctorPractices(rows, "clinic");
    assert.equal(result.length, 1);
    assert.equal(result[0].practice_id, "b");
    assert.equal(result[0].fee_minor, "100000");
  }
});

test("available practice wins and separate doctors with the same name remain separate", () => {
  const { uniqueDoctorPractices } = load(
    "../src/features/doctors/utils/doctorSearch.ts"
  );
  const base = {
    doctor_id: "one",
    doctor_name: "Same name",
    practice_id: "a",
    service_code: "clinic-service",
    fee_minor: "10000",
    has_available_slots: false,
    distance_meters: 10,
  };
  const available = {
    ...base,
    practice_id: "b",
    has_available_slots: true,
    distance_meters: 500,
  };
  const other = { ...base, doctor_id: "two", practice_id: "c" };
  const result = uniqueDoctorPractices([base, available, other], "clinic");
  assert.equal(result.length, 2);
  assert.equal(result.find((row) => row.doctor_id === "one").practice_id, "b");
});

test("earliest available location wins, then nearest location for equal times", () => {
  const { uniqueDoctorPractices } = load(
    "../src/features/doctors/utils/doctorSearch.ts"
  );
  const later = {
    doctor_id: "one",
    practice_id: "a",
    service_code: "clinic-service",
    fee_minor: "10000",
    has_available_slots: true,
    next_available_at: "2026-10-15T12:00:00Z",
    distance_meters: 10,
  };
  const earlier = {
    ...later,
    practice_id: "b",
    next_available_at: "2026-10-15T10:00:00Z",
    distance_meters: 500,
  };
  const nearest = { ...earlier, practice_id: "c", distance_meters: 100 };
  assert.equal(
    uniqueDoctorPractices([later, earlier, nearest], "clinic")[0].practice_id,
    "c"
  );
});

test("availability text uses the practice timezone and keeps the facility name", () => {
  const { practiceAvailabilityLabel } = load(
    "../src/features/doctors/utils/doctorDisplay.ts",
    { "@startup/contracts": {} }
  );
  const practice = {
    has_available_slots: true,
    next_available_at: "2026-10-15T13:00:00Z",
    timezone: "Asia/Kolkata",
    facility_name: "San Hospital",
  };
  const text = practiceAvailabilityLabel(
    practice,
    true,
    new Date("2026-10-15T12:00:00Z")
  );
  assert.match(text, /Today, 6:30.*San Hospital/);
  assert.equal(
    practiceAvailabilityLabel({ ...practice, has_available_slots: false }),
    "No appointments available · San Hospital"
  );
});

test("doctor card omits appointment availability and still opens the profile", () => {
  const jsx = (type, props) => ({ type, props });
  const { default: DoctorCard } = load(
    "../src/features/doctors/components/DoctorCard.tsx",
    {
      react: { useRef: (value) => ({ current: value }) },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": {
        View: "View",
        StyleSheet: { create: (value) => value },
      },
      "lucide-react-native": { Briefcase: "Briefcase", UserRound: "UserRound" },
      "@startup/design-tokens": {
        colors: { patient: {} },
        fontFamilies: {},
        radius: {},
        surfaces: { card: {} },
      },
      "@startup/mobile-ui": { AppText: "Text", Card: "Card" },
    }
  );
  let opened = false;
  const card = DoctorCard({
    name: "Doctor-02",
    qualification: "MBBS",
    specialty: "General Physician",
    experience: "15 Years",
    onPress: () => {
      opened = true;
    },
  });
  assert.doesNotMatch(JSON.stringify(card), /No appointments available/);
  card.props.onPress();
  assert.equal(opened, true);
});

test("switching locations resets slot state and confirms the selected location and fee", async () => {
  const state = [];
  let cursor = 0;
  const alerts = [],
    bookings = [],
    requests = [];
  let bookingPending = false;
  const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
  const locations = ["a", "b"].map((id, index) => ({
    practice_id: id,
    practice_service_id: `service-${id}`,
    doctor_name: "Doctor",
    service_code: "clinic-service",
    service_name: "Clinic",
    facility_name: `Clinic ${id}`,
    address: `Address ${id}`,
    fee_minor: String((index + 1) * 10000),
    currency: "INR",
    specialties: [],
    languages: [],
    experience_years: 5,
    online_enabled: false,
  }));
  const slots = (id) => [
    {
      practice_id: id,
      practice_service_id: `service-${id}`,
      service_mode: "clinic",
      window_id: `window-${id}`,
      starts_at: "2026-10-16T10:00:00Z",
      timezone: "Asia/Kolkata",
      fee_minor: id === "a" ? "10000" : "20000",
      currency: "INR",
    },
  ];
  const mocks = {
    react: {
      useState: (initial) => {
        const index = cursor++;
        if (!(index in state))
          state[index] = typeof initial === "function" ? initial() : initial;
        return [
          state[index],
          (next) => {
            state[index] =
              typeof next === "function" ? next(state[index]) : next;
          },
        ];
      },
      useEffect: () => {},
      useCallback: (fn) => fn,
      useRef: (value) => ({ current: value }),
      useTransition: () => [false, (fn) => fn()],
    },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": {
      View: "View",
      Pressable: "Pressable",
      Alert: { alert: (...args) => alerts.push(args) },
      ScrollView: "ScrollView",
      useWindowDimensions: () => ({ height: 844 }),
      StyleSheet: { create: (value) => value },
    },
    "expo-router": { router: { back: () => {} }, useFocusEffect: () => {} },
    "expo-crypto": { randomUUID: () => "booking-key" },
    "expo-haptics": {},
    "expo-location": {},
    "@tanstack/react-query": {
      useQueryClient: () => ({}),
      useQuery: (options) => {
        requests.push(options.queryKey);
        const kind = options.queryKey[0];
        return {
          data:
            kind === "public-practice"
              ? locations
              : kind === "clinic-slots"
                ? slots(options.queryKey[1])
                : kind === "appointment-booking-options"
                  ? { auto_accept: false, requires_payment: false }
                  : kind === "my-family-profiles"
                    ? []
                    : undefined,
        };
      },
      useMutation: (options) => ({
        isPending: bookingPending,
        mutate: (args) => {
          bookingPending = true;
          return options.mutationFn(args);
        },
      }),
    },
    "@startup/data-access": {
      prepareAppointmentBooking: async (_client, args) => {
        bookings.push(args);
        return {
          appointment_id: "appointment",
          status: "pending",
          requires_payment: false,
        };
      },
    },
    "@startup/design-tokens": {
      colors: { patient: {} },
      fontFamilies: {},
      spacing: { lg: 16 },
    },
    "@startup/mobile-ui": {
      AppText: "Text",
      Button: "Button",
      ModalSurface: "Modal",
      FadedScrollView: "Scroll",
      Header: "Header",
      Skeleton: "Skeleton",
      useToast: () => ({ showToast: () => {} }),
      useToastFeedback: () => {},
    },
    "../components/DoctorCard": { default: "DoctorCard" },
    "../components/index": {
      AboutDoctor: "AboutDoctor",
      BookSlots: "BookSlots",
      ProfileTabs: "Tabs",
      HomeVisitAddress: "Address",
      OnlineConsultation: "Online",
    },
    "../../appointments/utils/consultationFlow": {
      consultationFlows: { "Clinic Visit": {} },
    },
    "../../../services/supabase": {
      supabase: {},
      useMobileSession: () => ({ profile: { patient_id: "patient" } }),
    },
    "../utils/doctorDisplay": {
      formatConsultationFee: (minor) => `₹${Number(minor) / 100}`,
      practiceAvailabilityLabel: () => "Available",
    },
    "../../locations/locationDisplay": {},
  };
  const { DoctorProfileScreen } = load(
    "../src/features/doctors/screens/DoctorProfileScreen.tsx",
    mocks
  );
  const render = () => {
    cursor = 0;
    const nodes = [];
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object") return;
      nodes.push(node);
      walk(
        typeof node.type === "function"
          ? node.type(node.props)
          : node.props?.children
      );
    };
    walk(
      DoctorProfileScreen({
        practiceId: "a",
        serviceId: "service-a",
        consultationType: "Clinic Visit",
      })
    );
    return nodes;
  };
  render()
    .find((node) => node.type === "Tabs")
    .props.onTabChange("slots");
  let nodes = render();
  assert.equal(nodes.find((node) => node.type === "BookSlots").key, "a:clinic");
  nodes
    .filter((node) => node.props.accessibilityRole === "radio")[1]
    .props.onPress();
  nodes = render();
  const booking = nodes.find((node) => node.type === "BookSlots");
  assert.equal(booking.key, "b:clinic");
  assert.equal(booking.props.slots[0].window_id, "window-b");
  assert.ok(
    requests.some((key) => key[0] === "practice-bio" && key[1] === "b")
  );
  booking.props.onBookAppointment({
    patientId: "patient",
    time: "window-a",
    reason: "Checkup",
  });
  assert.equal(alerts.length, 0);
  booking.props.onBookAppointment({
    patientId: "patient",
    time: "window-b",
    reason: "Checkup",
  });
  nodes = render();
  const modal = nodes.find((node) => node.type === "Modal");
  assert.equal(modal.props.visible, true);
  assert.match(JSON.stringify(modal), /Clinic b/);
  assert.match(JSON.stringify(modal), /Address b/);
  assert.match(JSON.stringify(modal), /₹200/);
  assert.equal(alerts.length, 0);
  assert.equal(bookings.length, 0);
  assert.equal(
    nodes.find((node) => node.type === "BookSlots").props.busy,
    true
  );
  assert.equal(
    nodes.find((node) => node.type === "BookSlots").props.openingConfirmation,
    true
  );
  assert.equal(
    nodes.find((node) => node.props.label === "Request appointment").props
      .loading,
    false
  );
  modal.props.onShow();
  nodes = render();
  assert.equal(
    nodes.find((node) => node.type === "BookSlots").props.openingConfirmation,
    false
  );
  await nodes
    .find(
      (node) =>
        node.type === "Button" && node.props.label === "Request appointment"
    )
    .props.onPress();
  assert.equal(bookings[0].practiceServiceId, "service-b");
  assert.equal(bookings[0].windowId, "window-b");
  nodes = render();
  assert.ok(nodes.some((node) => node.props.testID === "booking-progress"));
  assert.ok(!nodes.some((node) => node.props.label === "Request appointment"));
  assert.equal(
    nodes.find((node) => node.type === "BookSlots").props.busy,
    true
  );
  assert.equal(
    nodes.find((node) => node.type === "BookSlots").props.openingConfirmation,
    false
  );
});

test("Book Slots automatically selects the earliest generated date after loading and allows booking its time", () => {
  const state = [];
  let cursor = 0;
  let effects = [];
  const bookings = [];
  const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
  const react = {
    useState: (initial) => {
      const index = cursor++;
      if (!(index in state))
        state[index] = typeof initial === "function" ? initial() : initial;
      return [
        state[index],
        (next) => {
          state[index] = typeof next === "function" ? next(state[index]) : next;
        },
      ];
    },
    useRef: (initial) => {
      const index = cursor++;
      if (!(index in state)) state[index] = { current: initial };
      return state[index];
    },
    useMemo: (fn) => fn(),
    useEffect: (fn) => effects.push(fn),
  };
  const { BookSlots } = load(
    "../src/features/doctors/components/BookSlots.tsx",
    {
      react,
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": {
        ScrollView: "ScrollView",
        View: "View",
        StyleSheet: { create: (styles) => styles },
      },
      "lucide-react-native": {},
      "@startup/contracts": { formatDisplayDate: (value) => value },
      "@startup/design-tokens": {
        colors: { patient: {} },
        fontFamilies: {},
        radius: {},
        surfaces: { card: {} },
      },
      "@startup/mobile-ui": {
        AppText: "Text",
        Card: "Card",
        Button: "Button",
        Chip: "Chip",
        FadedScrollView: "Scroll",
        Input: "Input",
        Loader: "Loader",
        TimeSlot: "TimeSlot",
        useToast: () => ({ showToast: () => {} }),
        useToastFeedback: () => {},
      },
      "../utils/doctorProfileConstants": {
        months: Array.from({ length: 12 }, (_, i) => ({ name: String(i) })),
      },
      "../utils/doctorDisplay": {
        formatConsultationFee: (minor) => `₹${Number(minor) / 100}`,
      },
    }
  );
  const first = new Date(Date.now() + 2 * 86400000).toISOString();
  const later = new Date(Date.now() + 3 * 86400000).toISOString();
  const props = {
    slots: [],
    loading: true,
    consultationType: "Clinic Visit",
    patientOptions: [{ id: "patient", verified: true, label: "Self" }],
    onBookAppointment: (selection) => bookings.push(selection),
    timeZone: "Asia/Kolkata",
  };
  const render = () => {
    cursor = 0;
    effects = [];
    const nodes = [];
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object") return;
      nodes.push(node);
      walk(
        typeof node.type === "function"
          ? node.type(node.props)
          : node.props?.children
      );
    };
    walk(BookSlots(props));
    effects.forEach((fn) => fn());
    return nodes;
  };
  assert.equal(render().filter((node) => node.type === "TimeSlot").length, 0);
  props.loading = false;
  props.slots = [
    {
      window_id: "later",
      starts_at: later,
      fee_minor: "50000",
      currency: "INR",
    },
    {
      window_id: "first",
      starts_at: first,
      fee_minor: "50000",
      currency: "INR",
    },
  ];
  render();
  let nodes = render();
  const times = nodes.filter((node) => node.type === "TimeSlot");
  assert.equal(times.length, 1);
  assert.equal(times[0].key, "first");
  const availability = nodes.find(
    (node) => node.props.children === "Choose any available time below."
  );
  assert.ok(availability);
  assert.equal(
    nodes.find(
      (node) =>
        node.type === "Button" && node.props.label === "Book Appointment"
    ).props.disabled,
    true
  );
  times[0].props.onPress();
  nodes = render();
  const book = nodes.find(
    (node) => node.type === "Button" && node.props.label === "Book Appointment"
  );
  assert.equal(book.props.disabled, false);
  book.props.onPress();
  assert.equal(bookings[0].time, "first");
  props.busy = true;
  const blocked = render().find(
    (node) => node.props.label === "Book Appointment"
  );
  assert.equal(blocked.props.disabled, true);
  assert.notEqual(blocked.props.loading, true);
  blocked.props.onPress();
  assert.equal(bookings.length, 1);
  props.openingConfirmation = true;
  assert.equal(
    render().find((node) => node.props.label === "Book Appointment").props
      .loading,
    true
  );
  props.openingConfirmation = false;
  props.busy = false;
  // A published schedule can change while this component stays mounted.
  props.slots = [
    {
      window_id: "replacement",
      starts_at: later,
      fee_minor: "50000",
      currency: "INR",
    },
  ];
  nodes = render();
  assert.equal(
    nodes.filter((node) => node.type === "TimeSlot")[0].key,
    "replacement"
  );
  assert.equal(
    nodes.find(
      (node) =>
        node.type === "Button" && node.props.label === "Book Appointment"
    ).props.disabled,
    true
  );
  props.slots = [];
  render();
  props.slots = [
    {
      window_id: "fresh",
      starts_at: first,
      fee_minor: "50000",
      currency: "INR",
    },
  ];
  assert.equal(
    render().filter((node) => node.type === "TimeSlot")[0].key,
    "fresh"
  );
});
