package com.example.srihomeoclinic.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density

@Immutable
data class SriColorPalette(
    val background: Color,
    val foreground: Color,
    val card: Color,
    val surface: Color,
    val primary: Color,
    val onPrimary: Color,
    val secondary: Color,
    val accent: Color,
    val mutedForeground: Color,
    val border: Color,
    val inputBorder: Color,
    val success: Color,
    val successBg: Color,
    val warning: Color,
    val warningBg: Color,
    val info: Color,
    val infoBg: Color,
    val crimson: Color,
    val chartGold: Color,
    val chartGreen: Color,
    val chartCrimson: Color
)

val WarmIvoryLightPalette = SriColorPalette(
    background = Color(0xFFF6F2EA),
    foreground = Color(0xFF1F1C18),
    card = Color(0xFFFCF9F3),
    surface = Color(0xFFF0EAE0),
    primary = Color(0xFF8C6A22),
    onPrimary = Color(0xFFFFFFFF),
    secondary = Color(0xFFEBE4D6),
    accent = Color(0xFFF4ECDC),
    mutedForeground = Color(0xFF6B6358),
    border = Color(0xFFDDD5C7),
    inputBorder = Color(0xFFCFC5B4),
    success = Color(0xFF1D7A4C),
    successBg = Color(0xFFE6F4EC),
    warning = Color(0xFFB4690E),
    warningBg = Color(0xFFFCF1E1),
    info = Color(0xFF1E6091),
    infoBg = Color(0xFFE6F0F8),
    crimson = Color(0xFFB83232),
    chartGold = Color(0xFFB58A4A),
    chartGreen = Color(0xFF2B8A5B),
    chartCrimson = Color(0xFFC94A4A)
)

val SmokedCharcoalDarkPalette = SriColorPalette(
    background = Color(0xFF141210),
    foreground = Color(0xFFF4EFE6),
    card = Color(0xFF1D1A16),
    surface = Color(0xFF26221D),
    primary = Color(0xFFD9AE5F),
    onPrimary = Color(0xFF18140E),
    secondary = Color(0xFF2A251F),
    accent = Color(0xFF2E271C),
    mutedForeground = Color(0xFFA69D90),
    border = Color(0xFF332D25),
    inputBorder = Color(0xFF423A30),
    success = Color(0xFF4CC38A),
    successBg = Color(0xFF162C22),
    warning = Color(0xFFF0A44B),
    warningBg = Color(0xFF2E2213),
    info = Color(0xFF63B3ED),
    infoBg = Color(0xFF152636),
    crimson = Color(0xFFE56B6B),
    chartGold = Color(0xFFD9AE5F),
    chartGreen = Color(0xFF4CC38A),
    chartCrimson = Color(0xFFE56B6B)
)

val LocalSriColors = staticCompositionLocalOf { WarmIvoryLightPalette }

object SriTheme {
    val colors: SriColorPalette
        @Composable
        get() = LocalSriColors.current
}

private val LightM3Scheme = lightColorScheme(
    primary = WarmIvoryLightPalette.primary,
    onPrimary = WarmIvoryLightPalette.onPrimary,
    background = WarmIvoryLightPalette.background,
    onBackground = WarmIvoryLightPalette.foreground,
    surface = WarmIvoryLightPalette.card,
    onSurface = WarmIvoryLightPalette.foreground
)

private val DarkM3Scheme = darkColorScheme(
    primary = SmokedCharcoalDarkPalette.primary,
    onPrimary = SmokedCharcoalDarkPalette.onPrimary,
    background = SmokedCharcoalDarkPalette.background,
    onBackground = SmokedCharcoalDarkPalette.foreground,
    surface = SmokedCharcoalDarkPalette.card,
    onSurface = SmokedCharcoalDarkPalette.foreground
)

@Composable
fun SriHomeoClinicTheme(
    darkTheme: Boolean = false,
    fontScale: Float = 1.0f,
    content: @Composable () -> Unit
) {
    val palette = if (darkTheme) SmokedCharcoalDarkPalette else WarmIvoryLightPalette
    val colorScheme = if (darkTheme) DarkM3Scheme else LightM3Scheme
    val currentDensity = LocalDensity.current
    val scaledDensity = Density(
        density = currentDensity.density,
        fontScale = currentDensity.fontScale * fontScale.coerceIn(0.85f, 1.25f)
    )

    CompositionLocalProvider(
        LocalSriColors provides palette,
        LocalDensity provides scaledDensity
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            content = content
        )
    }
}
