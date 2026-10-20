import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";
import { router } from "expo-router";

import { Button, Card, Field, PageTitle, commonStyles } from "@/components/ui";
import { supabase } from "@/lib/supabase";

type OrgType = "donor" | "recipient";

export default function OnboardingScreen() {
  const [type, setType] = useState<OrgType>("donor");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [barangay, setBarangay] = useState("");
  const [address, setAddress] = useState("");
  const [about, setAbout] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      const intended = data.user.user_metadata?.intended_org_type;
      if (intended === "donor" || intended === "recipient") setType(intended);
      if (typeof data.user.user_metadata?.display_name === "string") {
        setContactName(data.user.user_metadata.display_name);
      }
    });
  }, []);

  async function submit() {
    if (name.trim().length < 2 || city.trim().length < 2 || !barangay.trim()) {
      setError("Enter the organization name, city, and barangay.");
      return;
    }

    setLoading(true);
    setError("");

    const { error: rpcError } = await supabase.rpc("register_organization", {
      p_name: name.trim(),
      p_type: type,
      p_city: city.trim(),
      p_barangay: barangay.trim(),
      p_about: about.trim(),
      p_address: address.trim(),
      p_contact_name: contactName.trim(),
      p_contact_phone: contactPhone.trim(),
      p_document_paths: [],
    });

    setLoading(false);

    if (rpcError) {
      setError(rpcError.details || rpcError.message);
      return;
    }

    router.replace("/(tabs)/home");
  }

  return (
    <KeyboardAvoidingView style={commonStyles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={commonStyles.content} keyboardShouldPersistTaps="handled">
        <PageTitle title="Organization setup" subtitle="Submit your organization for SharePlate verification." />

        <Card>
          <Text style={commonStyles.cardTitle}>{type === "donor" ? "Donor organization" : "Recipient organization"}</Text>
          <Text style={commonStyles.body}>
            Your account role was selected during registration. Donor and recipient accounts stay separate.
          </Text>
        </Card>

        <Field value={name} onChangeText={setName} placeholder="Organization name" />
        <Field value={city} onChangeText={setCity} placeholder="City" />
        <Field value={barangay} onChangeText={setBarangay} placeholder="Barangay" />
        <Field value={address} onChangeText={setAddress} placeholder="Address" />
        <Field value={contactName} onChangeText={setContactName} placeholder="Contact person" />
        <Field value={contactPhone} onChangeText={setContactPhone} placeholder="Contact number" keyboardType="phone-pad" />
        <Field value={about} onChangeText={setAbout} placeholder="About the organization" multiline />

        <Text style={commonStyles.small}>
          Verification documents can still be attached from the web dashboard. The organization will start in pending status.
        </Text>

        {error ? <Text style={commonStyles.error}>{error}</Text> : null}
        <Button title="Submit organization" loading={loading} onPress={() => void submit()} />
        <Button title="Cancel" secondary onPress={() => router.replace("/(tabs)/home")} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
