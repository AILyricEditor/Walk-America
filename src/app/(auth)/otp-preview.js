import { View } from 'react-native';

import OTPInput from '../../components/OTPInput';

export default function OtpPreviewScreen() {
  return (
    <View style={{ flex: 1, padding: 40, gap: 40 }}>
      <OTPInput value="123" onChangeText={() => {}} separatorAfter={3} />
      <OTPInput
        value="123456"
        onChangeText={() => {}}
        variant="underline"
        success
        successText="Code accepted"
      />
      <OTPInput
        value="12"
        onChangeText={() => {}}
        variant="pill"
        secure
        separatorAfter={2}
      />
      <OTPInput
        value="999999"
        onChangeText={() => {}}
        error
        errorText="That code does not match, please try again."
      />
    </View>
  );
}
