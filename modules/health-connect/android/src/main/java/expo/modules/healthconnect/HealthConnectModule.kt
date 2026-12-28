package expo.modules.healthconnect

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.RemoteException
import android.provider.Settings
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.time.TimeRangeFilter
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeParseException

private const val STEPS_PERMISSION_INPUT = "steps"

class HealthConnectUnavailableException(message: String) :
  CodedException("ERR_HEALTH_CONNECT_UNAVAILABLE", message, null)

class HealthConnectPermissionException(message: String) :
  CodedException("ERR_HEALTH_CONNECT_PERMISSION", message, null)

class HealthConnectDateException(message: String) :
  CodedException("ERR_HEALTH_CONNECT_INVALID_DATE", message, null)

class HealthConnectReadException(message: String) :
  CodedException("ERR_HEALTH_CONNECT_READ", message, null)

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
  private val historyPermission = "android.permission.health.READ_HEALTH_DATA_HISTORY"
  private val requestedPermissions = setOf(stepsPermission, historyPermission)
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
        StepsPermissionContract(requestedPermissions)
      )
    }

    AsyncFunction("isAvailable") {
      val context = requireContext()
      val status = HealthConnectClient.getSdkStatus(context)
      availabilityReason(context, status)
    }

    AsyncFunction("getPermissionStatus") Coroutine { ->
      val granted = requireClient().permissionController.getGrantedPermissions()
      granted.contains(stepsPermission)
    }

    AsyncFunction("openSettings") {
      val context = requireContext()
      val healthConnectSettings = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

      try {
        context.startActivity(healthConnectSettings)
        "health_connect"
      } catch (error: Exception) {
        // Older installations may not handle the Health Connect action.
        val appSettings = Intent(
          Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
          Uri.parse("package:${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        context.startActivity(appSettings)
        "app_settings"
      }
    }

    AsyncFunction("requestStepsPermission") Coroutine { ->
      val client = requireClient()

      val grantedPermissions = client.permissionController.getGrantedPermissions()
      val hasSteps = grantedPermissions.contains(stepsPermission)
      val hasHistory = grantedPermissions.contains(historyPermission)
      if (hasSteps && hasHistory) {
        return@Coroutine true
      }

      val launcher = stepsPermissionLauncher
        ?: throw HealthConnectPermissionException("Health Connect permission launcher is not ready.")

      if (appContext.currentActivity == null) {
        throw HealthConnectPermissionException(
          "A foreground activity is required to request Health Connect permission."
        )
      }

      val result = launcher.launch(STEPS_PERMISSION_INPUT)
      // Steps permission is required for this app; history permission enables older data.
      result.contains(stepsPermission)
    }

    AsyncFunction("readDailySteps") Coroutine { date: String ->
      val client = requireClient()
      val zoneId = ZoneId.systemDefault()
      val localDate = try {
        LocalDate.parse(date)
      } catch (error: DateTimeParseException) {
        throw HealthConnectDateException("Expected date in YYYY-MM-DD format.")
      }

      if (localDate.isAfter(LocalDate.now(zoneId))) {
        throw HealthConnectDateException("Date cannot be in the future.")
      }

      val granted = client.permissionController.getGrantedPermissions()
      if (!granted.contains(stepsPermission)) {
        throw HealthConnectPermissionException(
          "Step permission is not granted. Request permission before reading steps."
        )
      }

      // Local midnight to local midnight, so DST changes are handled by the zone.
      val startTime = localDate.atStartOfDay(zoneId).toInstant()
      val endTime = localDate.plusDays(1).atStartOfDay(zoneId).toInstant()

      try {
        val response = client.aggregate(
          AggregateRequest(
            metrics = setOf(StepsRecord.COUNT_TOTAL),
            timeRangeFilter = TimeRangeFilter.between(startTime, endTime)
          )
        )
        mapOf("date" to date, "steps" to response[StepsRecord.COUNT_TOTAL])
      } catch (error: SecurityException) {
        throw HealthConnectPermissionException(
          "Step permission was revoked. Request permission again."
        )
      } catch (error: RemoteException) {
        throw HealthConnectReadException("Could not reach Health Connect. Try again.")
      } catch (error: IOException) {
        throw HealthConnectReadException(
          "Could not read steps from Health Connect. Try again."
        )
      }
    }

    /**
     * Daily step totals for an inclusive local-date range (`YYYY-MM-DD` to
     * `YYYY-MM-DD`), oldest first. One native call aggregates each day in
     * Health Connect (midnight to midnight in the device zone), so callers get
     * the full step history without hundreds of bridge round-trips. Days
     * outside the recorded data come back with a null total from the
     * aggregate, matching `readDailySteps`.
     */
    AsyncFunction("readStepHistory") Coroutine { startDate: String, endDate: String ->
      val client = requireClient()
      val zoneId = ZoneId.systemDefault()
      val start = try {
        LocalDate.parse(startDate)
      } catch (error: DateTimeParseException) {
        throw HealthConnectDateException("Expected start date in YYYY-MM-DD format.")
      }
      val requestedEnd = try {
        LocalDate.parse(endDate)
      } catch (error: DateTimeParseException) {
        throw HealthConnectDateException("Expected end date in YYYY-MM-DD format.")
      }

      if (requestedEnd.isBefore(start)) {
        throw HealthConnectDateException("End date must not be before start date.")
      }

      // Clamp to today in case the device clock is ahead of the request.
      val today = LocalDate.now(zoneId)
      val end = if (requestedEnd.isAfter(today)) today else requestedEnd

      val granted = client.permissionController.getGrantedPermissions()
      if (!granted.contains(stepsPermission)) {
        throw HealthConnectPermissionException(
          "Step permission is not granted. Request permission before reading steps."
        )
      }

      try {
        val results = mutableListOf<Map<String, Any?>>()
        var date = start
        while (!date.isAfter(end)) {
          val startTime = date.atStartOfDay(zoneId).toInstant()
          val endTime = date.plusDays(1).atStartOfDay(zoneId).toInstant()
          val response = client.aggregate(
            AggregateRequest(
              metrics = setOf(StepsRecord.COUNT_TOTAL),
              timeRangeFilter = TimeRangeFilter.between(startTime, endTime)
            )
          )
          results.add(mapOf("date" to date.toString(), "steps" to response[StepsRecord.COUNT_TOTAL]))
          date = date.plusDays(1)
        }
        results
      } catch (error: SecurityException) {
        throw HealthConnectPermissionException(
          "Step permission was revoked. Request permission again."
        )
      } catch (error: RemoteException) {
        throw HealthConnectReadException("Could not reach Health Connect. Try again.")
      } catch (error: IOException) {
        throw HealthConnectReadException(
          "Could not read steps from Health Connect. Try again."
        )
      }
    }

    AsyncFunction("readStepsBetween") Coroutine { startTime: String, endTime: String ->
      val client = requireClient()
      val start = try {
        Instant.parse(startTime)
      } catch (error: DateTimeParseException) {
        throw HealthConnectDateException("Expected start time as an ISO-8601 timestamp.")
      }
      val requestedEnd = try {
        Instant.parse(endTime)
      } catch (error: DateTimeParseException) {
        throw HealthConnectDateException("Expected end time as an ISO-8601 timestamp.")
      }

      // Health Connect records live on the absolute timeline, so the range is
      // timezone-independent. Clamp to now in case the device clock is ahead.
      val now = Instant.now()
      val end = if (requestedEnd.isAfter(now)) now else requestedEnd

      if (!end.isAfter(start)) {
        throw HealthConnectDateException("End time must be after start time.")
      }

      val granted = client.permissionController.getGrantedPermissions()
      if (!granted.contains(stepsPermission)) {
        throw HealthConnectPermissionException(
          "Step permission is not granted. Request permission before reading steps."
        )
      }

      try {
        // Aggregating in Health Connect avoids summing overlapping raw records.
        val response = client.aggregate(
          AggregateRequest(
            metrics = setOf(StepsRecord.COUNT_TOTAL),
            timeRangeFilter = TimeRangeFilter.between(start, end)
          )
        )
        mapOf(
          "startTime" to start.toString(),
          "endTime" to end.toString(),
          "steps" to response[StepsRecord.COUNT_TOTAL]
        )
      } catch (error: SecurityException) {
        throw HealthConnectPermissionException(
          "Step permission was revoked. Request permission again."
        )
      } catch (error: RemoteException) {
        throw HealthConnectReadException("Could not reach Health Connect. Try again.")
      } catch (error: IOException) {
        throw HealthConnectReadException(
          "Could not read steps from Health Connect. Try again."
        )
      }
    }
  }
}
