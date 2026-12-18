import { ScrollView, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { CheckoutStackParamList } from '../../../navigation/types'
import { useTheme } from '../../../theme'
import { AddressForm } from '../components/AddressForm'
import { ScreenHeader } from '../../../components/ui/ScreenHeader'
import { CollapsingHeader } from '../../../components/ui/CollapsingHeader'
import { useCollapsingHeader } from '../../../components/ui/useCollapsingHeader'
import Animated from 'react-native-reanimated'
import { KeyboardAwareScreen } from '../../../components/ui/KeyboardAwareScreen'
import { useCheckoutSession } from '../hooks/useCheckoutSession'

type Props = NativeStackScreenProps<CheckoutStackParamList, 'Address'>

export default function AddressScreen({ navigation }: Props) {
  const theme = useTheme()
  const collapse = useCollapsingHeader()
  const session = useCheckoutSession()

  return (
    <KeyboardAwareScreen style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <Animated.ScrollView
          onScroll={collapse.onScroll}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          contentContainerStyle={[{ padding: theme.spacing(2) }, { paddingTop: collapse.height + theme.spacing(1) }]}
          keyboardShouldPersistTaps="handled"
        >
          <AddressForm
            initialEmail={session.email}
            initialAddress={session.address}
            onSubmit={({ email, address }) => {
              session.setEmail(email)
              session.setAddress(address)
              navigation.navigate('Shipping')
            }}
          />
        </Animated.ScrollView>
        <CollapsingHeader collapse={collapse}>
          <ScreenHeader title="Delivery address" onBack={navigation.goBack} />
        </CollapsingHeader>
      </View>
    </KeyboardAwareScreen>
  )
}
