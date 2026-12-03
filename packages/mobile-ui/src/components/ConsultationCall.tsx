import { FloatingVideo } from "./FloatingVideo";
import { AppText as Text } from "../primitives/AppText";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Camera,
  CameraOff,
  ChevronLeft,
  MessageCircle,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  SwitchCamera,
  X,
} from "lucide-react-native";
import { colors, fontFamilies } from "@startup/design-tokens";
import { Input } from "../primitives/Input";
import { useToast } from "../primitives/Toast";
import type {
  CallMessage,
  ConsultationCallProps,
} from "../types/consultationCall";

export { clampCallPreview } from "../utils/callPreview";

export type {
  CallMessage,
  ConsultationCallProps,
} from "../types/consultationCall";

export function ConsultationCall(props: ConsultationCallProps) {
  const { theme, name, messages, identityId } = props;
  const palette = colors[theme];
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [chat, setChat] = useState(props.initialChat ?? false);
  const [draft, setDraft] = useState("");
  const [unread, setUnread] = useState(0);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const seen = useRef<Set<string> | null>(null);
  const list = useRef<FlatList<CallMessage>>(null);
  useEffect(() => {
    if (!messages || !identityId) return;
    if (!seen.current) {
      seen.current = new Set(messages.map((item) => item.id));
      return;
    }
    for (const item of messages) {
      if (seen.current.has(item.id)) continue;
      seen.current.add(item.id);
      if (item.sender_id !== identityId && !chat) {
        setUnread((value) => value + 1);
        showToast({
          title: `Message from ${name}`,
          message: item.body,
          type: "info",
        });
      }
    }
  }, [messages, identityId, chat, name, showToast]);
  async function send() {
    if (
      !draft.trim() ||
      props.sending ||
      !props.connected ||
      !props.chatAllowed
    )
      return;
    const body = draft.trim();
    try {
      await props.onSend(body);
      setDraft((current) => (current.trim() === body ? "" : current));
    } catch {
      /* The call owner reports the API error through the existing toast. */
    }
  }
  const control = (
    label: string,
    icon: ReactNode,
    onPress: () => void,
    active = false,
    danger = false,
    disabled = false
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        {
          backgroundColor: danger
            ? colors.danger
            : active
              ? palette.primary
              : "#FFFFFF",
          borderColor: danger ? colors.danger : palette.primary,
        },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {icon}
    </Pressable>
  );
  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.surface }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <CallHeader
        insets={insets}
        palette={palette}
        props={props}
        name={name}
        chat={chat}
        setChat={setChat}
      />
      <View
        style={styles.stage}
        onLayout={(event) => setFrame(event.nativeEvent.layout)}
      >
        {chat ? (
          <CallChatPane
            props={props}
            list={list}
            draft={draft}
            setDraft={setDraft}
            send={send}
          />
        ) : (
          <View style={StyleSheet.absoluteFill}>
            {props.remoteVideo}
            {props.notice ? (
              <View pointerEvents="none" style={styles.noticePill}>
                <Text variant="body" style={styles.noticeText}>
                  {props.notice}
                </Text>
              </View>
            ) : null}
          </View>
        )}
        <CallVideoPreview
          chat={chat}
          frame={frame}
          setChat={setChat}
          props={props}
        />
      </View>
      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}
      >
        <CallControls
          control={control}
          props={props}
          palette={palette}
          chat={chat}
          unread={unread}
          setChat={setChat}
          setUnread={setUnread}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function CallChatPane({
  props,
  list,
  draft,
  setDraft,
  send,
}: {
  props: ConsultationCallProps;
  list: RefObject<FlatList<CallMessage> | null>;
  draft: string;
  setDraft: (value: string) => void;
  send: () => Promise<void>;
}) {
  const { theme, identityId } = props;
  const palette = colors[theme];
  const ownBubble = useMemo(
    () => [
      styles.bubble,
      { alignSelf: "flex-end" as const, backgroundColor: palette.surface },
    ],
    [palette.surface]
  );
  const receivedBubble = useMemo(() => [styles.bubble, styles.received], []);
  const messageStyle = useMemo(
    () => [styles.message, { color: palette.text }],
    [palette.text]
  );
  const renderMessage = useCallback(
    ({ item }: { item: CallMessage }) => (
      <View style={item.sender_id === identityId ? ownBubble : receivedBubble}>
        <Text variant="body" style={messageStyle}>
          {item.body}
        </Text>
        <Text variant="caption" style={styles.time}>
          {new Date(item.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </View>
    ),
    [identityId, messageStyle, ownBubble, receivedBubble]
  );

  return (
    <View style={styles.thread}>
      <FlatList
        ref={list}
        data={props.messages ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          list.current?.scrollToEnd({ animated: false })
        }
        renderItem={renderMessage}
        ListEmptyComponent={
          <Text variant="body" style={styles.empty}>
            Messages shared during this consultation appear here.
          </Text>
        }
      />
      <View style={styles.composer}>
        <Input
          accessibilityLabel="Consultation message"
          placeholder={"Type a message…"}
          value={draft}
          onChangeText={setDraft}
          multiline
          maxLength={2000}
          editable={props.chatAllowed && props.connected && !props.sending}
          containerStyle={styles.input}
          style={styles.inputText}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          disabled={
            !draft.trim() ||
            props.sending ||
            !props.connected ||
            !props.chatAllowed
          }
          onPress={() => void send()}
          style={[
            styles.send,
            { backgroundColor: palette.primary },
            (!draft.trim() ||
              props.sending ||
              !props.connected ||
              !props.chatAllowed) &&
              styles.disabled,
          ]}
        >
          {props.sending ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <Send size={20} color={colors.white} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  headerButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { flex: 1, minWidth: 0 },
  name: {
    color: colors.white,
    fontFamily: fontFamilies.semibold,
    fontSize: 17,
  },
  status: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 3,
  },
  stage: { flex: 1, overflow: "hidden" },
  noticePill: {
    position: "absolute",
    alignSelf: "center",
    top: "45%",
    maxWidth: "80%",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  noticeText: {
    color: colors.white,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    textAlign: "center",
  },
  thread: { flex: 1, backgroundColor: colors.white },
  messages: { flexGrow: 1, padding: 16, paddingTop: 190, gap: 12 },
  bubble: { maxWidth: "84%", borderRadius: 14, padding: 12, gap: 5 },
  received: { alignSelf: "flex-start", backgroundColor: "#F0F2F5" },
  message: { fontFamily: fontFamilies.regular, fontSize: 15, lineHeight: 21 },
  time: {
    alignSelf: "flex-end",
    color: "#59636D",
    fontFamily: fontFamilies.regular,
    fontSize: 11,
  },
  empty: {
    color: "#59636D",
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 24,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    gap: 10,
  },
  input: { flex: 1 },
  inputText: { minHeight: 48, maxHeight: 100 },
  send: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  video: { flex: 1 },
  tinySelf: {
    position: "absolute",
    width: 42,
    height: 56,
    left: 6,
    bottom: 6,
    borderRadius: 8,
    overflow: "hidden",
  },
  flip: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#00000080",
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 24,
    backgroundColor: colors.white,
  },
  controls: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  control: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.65 },
  disabled: { opacity: 0.45 },
  badge: {
    position: "absolute",
    right: -10,
    top: -9,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontFamily: fontFamilies.semibold,
  },
});

function CallHeader({
  insets,
  palette,
  props,
  name,
  chat,
  setChat,
}: {
  insets: import("react-native-safe-area-context").EdgeInsets;
  palette: (typeof colors)[ConsultationCallProps["theme"]];
  props: ConsultationCallProps;
  name: string;
  chat: boolean;
  setChat: import("react").Dispatch<import("react").SetStateAction<boolean>>;
}) {
  return (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + 8, backgroundColor: palette.primary },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Leave call screen"
        onPress={props.onBack}
        style={styles.headerButton}
      >
        <ChevronLeft size={24} color={colors.white} />
      </Pressable>
      <View style={styles.heading}>
        <Text variant="body" numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text
          variant="body"
          style={styles.status}
          accessibilityLiveRegion="polite"
        >
          {props.notice
            ? props.notice
            : props.connected
              ? chat
                ? "In-call chat"
                : "Video consultation"
              : "Connecting…"}
        </Text>
      </View>
      {chat ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close chat and return to video"
          onPress={() => setChat(false)}
          style={styles.headerButton}
        >
          <X size={22} color={colors.white} />
        </Pressable>
      ) : null}
    </View>
  );
}

function CallVideoPreview({
  chat,
  frame,
  setChat,
  props,
}: {
  chat: boolean;
  frame: { width: number; height: number };
  setChat: import("react").Dispatch<import("react").SetStateAction<boolean>>;
  props: ConsultationCallProps;
}) {
  return (
    <FloatingVideo
      width={chat ? 132 : 104}
      height={chat ? 172 : 140}
      frame={frame}
    >
      <Pressable
        accessibilityRole={chat ? "button" : undefined}
        accessibilityLabel={chat ? "Return to full-screen video" : undefined}
        accessible={chat}
        disabled={!chat}
        onPress={() => setChat(false)}
        style={styles.video}
      >
        <View pointerEvents="none" style={styles.video}>
          {chat ? props.remoteVideo : props.localVideo}
        </View>
      </Pressable>
      {chat ? (
        <View pointerEvents="none" style={styles.tinySelf}>
          {props.localVideo}
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Flip your camera"
        disabled={!props.cameraEnabled || props.deviceBusy || !props.connected}
        onPress={props.onFlipCamera}
        style={[
          styles.flip,
          (!props.cameraEnabled || props.deviceBusy) && styles.disabled,
        ]}
      >
        <SwitchCamera size={18} color={colors.white} />
      </Pressable>
    </FloatingVideo>
  );
}

function CallControls({
  control,
  props,
  palette,
  chat,
  unread,
  setChat,
  setUnread,
}: {
  control: (
    label: string,
    icon: ReactNode,
    onPress: () => void,
    active?: boolean,
    danger?: boolean,
    disabled?: boolean
  ) => import("react").JSX.Element;
  props: ConsultationCallProps;
  palette: (typeof colors)[ConsultationCallProps["theme"]];
  chat: boolean;
  unread: number;
  setChat: import("react").Dispatch<import("react").SetStateAction<boolean>>;
  setUnread: import("react").Dispatch<import("react").SetStateAction<number>>;
}) {
  return (
    <View style={styles.controls}>
      {control(
        props.cameraEnabled ? "Turn camera off" : "Turn camera on",
        props.cameraEnabled ? (
          <Camera size={23} color={palette.primary} />
        ) : (
          <CameraOff size={23} color={colors.white} />
        ),
        props.onCamera,
        !props.cameraEnabled,
        false,
        props.deviceBusy || !props.connected
      )}
      {control(
        props.microphoneEnabled ? "Mute microphone" : "Unmute microphone",
        props.microphoneEnabled ? (
          <Mic size={23} color={palette.primary} />
        ) : (
          <MicOff size={23} color={colors.white} />
        ),
        props.onMicrophone,
        !props.microphoneEnabled,
        false,
        props.deviceBusy || !props.connected
      )}
      {control(
        chat ? "Close consultation chat" : "Open consultation chat",
        <View>
          <MessageCircle
            size={23}
            color={chat ? colors.white : palette.primary}
          />
          {!chat && unread > 0 ? (
            <View style={[styles.badge, { backgroundColor: palette.primary }]}>
              <Text variant="caption" style={styles.badgeText}>
                {unread > 9 ? "9+" : unread}
              </Text>
            </View>
          ) : null}
        </View>,
        () => {
          setChat((value) => !value);
          setUnread(0);
        },
        chat
      )}
      {control(
        "End call",
        <PhoneOff size={23} color={colors.white} />,
        props.onEnd,
        false,
        true
      )}
    </View>
  );
}
