package expo.modules.healthconnect

import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val STEPS_PERMISSION_INPUT = "steps"

class HealthConnectUnavailableException(message: String) :
  CodedException("ERR_HEALTH_CONNECT_UNAVAILABLE", message, null)

class HealthConnectPermissionException(message: String) :
  CodedException("ERR_HEALTH_CONNECT_PERMISSION", message, null)

/**
 * Adapts Health Connect's AndroidX permission contract to the Expo Modules
 * activity-result API. The input is unused; the module always requests the
 * step-read permission it declares.
 */
class StepsPermissionContract(
  private val permissions: Set<String>
) : AppContextActivityResultContract<String, Set<String>> {
  private val contract = PermissionController.createRequestPermissionResultContract()

  override fun createIntent(context: Context, input: String): Intent {
    return contract.createIntent(context, permissions)
  }

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): Set<String> {
    return contract.parseResult(resultCode, intent)
  }
}

class HealthConnectModule : Module() {
  private val stepsPermission = HealthPermission.getReadPermission(StepsRecord::class)
  private var stepsPermissionLauncher: AppContextActivityResultLauncher<String, Set<String>>? = null

  private fun requireContext(): Context =
    appContext.reactContext
      ?: throw HealthConnectUnavailableException("Android context is not available.")

  private fun availabilityReason(context: Context, status: Int): String {
    return when {
      status == HealthConnectClient.SDK_AVAILABLE -> "available"
      status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED ->
        "health_connect_update_required"
      Build.VERSION.SDK_INT < Build.VERSION_CODES.P -> "unsupported_android_version"
      status == HealthConnectClient.SDK_UNAVAILABLE -> "health_connect_not_installed"
      else -> "unknown"
    }
  }

  private fun availabilityMessage(reason: String): String {
    return when (reason) {
      "unsupported_android_version" -> "Health Connect requires Android 9 (API 28) or newer."
      "health_connect_not_installed" ->
        "Health Connect is not installed on this device. Install it from Google Play to continue."
      "health_connect_update_required" -> "Health Connect needs to be updated before it can be used."
      "unknown" -> "Health Connect is not available on this device."
      else -> "Health Connect is available."
    }
  }

  private fun requireClient(): HealthConnectClient {
    val context = requireContext()
    val status = HealthConnectClient.getSdkStatus(context)

    if (status != HealthConnectClient.SDK_AVAILABLE) {
      val reason = availabilityReason(context, status)
      throw HealthConnectUnavailableException(availabilityMessage(reason))
    }

    return HealthConnectClient.getOrCreate(context)
  }

  override fun definition() = ModuleDefinition {
    Name("HealthConnect")

    RegisterActivityContracts {
      stepsPermissionLauncher = registerForActivityResult(
        StepsPermissionContract(setOf(stepsPermission))
      )
    }

    AsyncFunction("isAvailable") {
      val context = requireContext()
      val status = HealthConnectClient.getSdkStatus(context)
      availabilityReason(context, status)
    }

    AsyncFunction("getPermissionStatus") Coroutine {
      val granted = requireClient().permissionController.getGrantedPermissions()
      granted.contains(stepsPermission)
    }

    AsyncFunction("requestStepsPermission") Coroutine {
      val client = requireClient()

      if (client.permissionController.getGrantedPermissions().contains(stepsPermission)) {
        return@Coroutine true
      }

      val launcher = stepsPermissionLauncher
        ?: throw HealthConnectPermissionException("Health Connect permission launcher is not ready.")

      if (appContext.currentActivity == null) {
        throw HealthConnectPermissionException(
          "A foreground activity is required to request Health Connect permission."
        )
      }

      val granted = launcher.launch(STEPS_PERMISSION_INPUT)
      granted.contains(stepsPermission)
    }
  }
}
