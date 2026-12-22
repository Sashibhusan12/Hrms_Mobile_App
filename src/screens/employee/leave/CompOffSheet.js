import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { formatDate, fromIso, toIso } from "../../../lib/format";
import { leaveApi } from "../../../lib/leaveProfileApi";
import { Button, C, ErrorBox, Field, s, Tap } from "../../../components/ui";
import { Chips, Sheet } from "../../../components/kit";

/** Ask for a comp-off: the holiday or weekly off you worked on (last 30 days), half or full day, and why. */
export default function CompOffSheet({ visible, onClose, onDone }) {
  const today = new Date();
  const [workedOn, setWorkedOn] = useState(toIso(today));
  const [days, setDays] = useState(1);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (visible) { setWorkedOn(toIso(new Date())); setDays(1); setReason(""); setError(""); } }, [visible]);

  const pick = () => {
    const min = new Date(); min.setDate(min.getDate() - 30);
    DateTimePickerAndroid.open({ value: fromIso(workedOn), mode: "date", maximumDate: new Date(), minimumDate: min,
      onChange: (e, d) => { if (e.type === "set" && d) setWorkedOn(toIso(d)); } });
  };

  const submit = async () => {
    setError("");
    if (reason.length > 500) { setError("The reason can be up to 500 characters."); return; }
    setBusy(true);
    try {
      await leaveApi.requestCompOff({ workedOn, days, reason: reason.trim() });
      onDone?.();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Request comp-off" subtitle="Worked on a holiday or your weekly off? Ask for a day off in return. Use it within 90 days.">
      <Text style={s.label}>Day you worked</Text>
      <Tap onPress={pick} accessibilityRole="button" accessibilityLabel={`Day you worked, ${formatDate(workedOn)}`} style={{ marginBottom: 14 }}>
        <View style={[s.input, { justifyContent: "center" }]}><Text style={{ fontSize: 16, color: C.ink }}>{formatDate(workedOn)}</Text></View>
      </Tap>
      <Text style={s.label}>How much</Text>
      <Chips options={[[1, "Full day"], [0.5, "Half day"]]} value={days} onChange={setDays} />
      <Field label="Reason" value={reason} onChangeText={setReason} multiline maxLength={500} placeholder="What did you work on? (optional)" />
      {!!error && <ErrorBox message={error} />}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Back" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Send" onPress={submit} loading={busy} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}
