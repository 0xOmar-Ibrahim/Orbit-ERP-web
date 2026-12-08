# apps/accounts/views.py
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import AnonRateThrottle
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import LoginSerializer, SignUPSerializer, AddEmployeeSerializer, UpdateEmployeeSerializer
from .models import Employee
from django.conf import settings
from django.http import JsonResponse
from django.shortcuts import redirect
from django.views.decorators.http import require_GET
from authlib.integrations.base_client.errors import OAuthError
from rest_framework_simplejwt.tokens import RefreshToken
from .models import RegistrationRequest
from .oidc import oauth
from ..helpers import get_user_permissions, validate_email_regex
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework.authentication import SessionAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.views import TokenRefreshView
from .authentication import CookieJWTAuthentication
from ..pagination import StandardPagination
from apps.hr.history import *
from django.db import transaction
# Assuming the first allowed origin is your frontend URL
FRONTEND_URL = "http://localhost:3000" 

class LoginThrottle(AnonRateThrottle):
    rate = "10/min"          # slows down password guessing

class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginThrottle]

    def post(self, request):
        serializer = LoginSerializer(
            data=request.data,
            context={"request": request}
        )
        serializer.is_valid(raise_exception=True)

        is_mobile = request.headers.get("X-Client-Type") == "Flutter"

        # Copy the dictionary to avoid modifying validated_data
        payload = dict(serializer.validated_data)

        if is_mobile:
            return Response(payload, status=status.HTTP_200_OK)

        refresh_token = payload.pop("refresh_token", None)

        response = Response(payload, status=status.HTTP_200_OK)

        if refresh_token:
            response.set_cookie(
                key="refresh_token",
                value=refresh_token,
                httponly=True,
                secure=request.is_secure(),  # HTTPS=True, HTTP=False
                samesite="Lax",
                path="/",
                max_age=7 * 24 * 3600,
            )

        return response

class LogoutView(APIView):
    authentication_classes = [
        CookieJWTAuthentication,
        JWTAuthentication,
        SessionAuthentication,
    ]
        
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = (
            request.COOKIES.get("refresh_token")
            or request.data.get("refresh")
        )

        if not refresh_token:
            response = Response(
                {"error": "Refresh token cookie is missing."},
                status=status.HTTP_400_BAD_REQUEST,
            )
            response.delete_cookie("access_token", path="/", samesite="Lax")
            response.delete_cookie("refresh_token", path="/", samesite="Lax")
            response.delete_cookie("sessionid", path="/", samesite="Lax")
            return response

        try:
            token = RefreshToken(refresh_token)
            token.blacklist()

        except TokenError:
            response = Response(
                {"error": "Invalid or expired refresh token."},
                status=status.HTTP_200_OK,
            )
            response.delete_cookie("access_token", path="/", samesite="Lax")
            response.delete_cookie("refresh_token", path="/", samesite="Lax")
            response.delete_cookie("sessionid", path="/", samesite="Lax")
            return response

        response = Response(
            {"message": "Successfully logged out."},
            status=status.HTTP_200_OK,
        )

        response.delete_cookie("access_token", path="/", samesite="Lax")
        response.delete_cookie("refresh_token", path="/", samesite="Lax")
        response.delete_cookie("sessionid", path="/", samesite="Lax")

        return response

class SignUP(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        serializer = SignUPSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        return Response(serializer.save())


class CustomTokenRefreshView(TokenRefreshView):

    def post(self, request):
        refresh_token = request.COOKIES.get("refresh_token") or request.data.get(
            "refresh"
        )

        if not refresh_token:
            return Response(
                {"error": "Refresh token cookie is missing."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = self.get_serializer(data={"refresh": refresh_token})

        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as e:
            return Response({"error": "invalid token"}, status=status.HTTP_401_UNAUTHORIZED)

        token_data = serializer.validated_data
        response = Response(token_data, status=status.HTTP_200_OK)

        if "refresh" in token_data:
            new_refresh_token = token_data.pop("refresh")
            response.set_cookie(
                key="refresh_token",
                value=str(new_refresh_token),
                httponly=True,
                secure=False,
                samesite="Lax",
                path="/",
                max_age=7 * 24 * 3600,
            )

        return response

class GetEmployeeStatus(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginThrottle]

    def get(self, request):
        employee_email = request.data.get("email")
        if not employee_email:
            return Response({"error": "Employee email is required."}, status=400) 

        reg_req = RegistrationRequest.objects.filter(
            work_email=employee_email
        ).order_by('-created_at').first()
        
        return Response({
            "user" : {
                "first_name": reg_req.first_name,
                "last_name": reg_req.last_name,
                "status": reg_req.status
            }
        })

class CurrentUserView(APIView):
    authentication_classes = [
        CookieJWTAuthentication,
        JWTAuthentication,
    ]
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        employee = request.user

        refresh = RefreshToken.for_user(employee)
        
        data = get_user_permissions(employee, refresh)
        del_refresh = data.pop("refresh_token")

        return Response(data, status=status.HTTP_200_OK)


class CookieDebugView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({
            "has_access_token": bool(
                request.COOKIES.get("access_token")
            ),
            "has_refresh_token": bool(
                request.COOKIES.get("refresh_token")
            ),
        })


class sso_mobile(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        retrieved_data = request.data

        first_name = retrieved_data.get("given_name")
        last_name = retrieved_data.get("family_name")
        email = validate_email_regex(retrieved_data.get("email"))
        iss = retrieved_data.get("iss")
        sub = retrieved_data.get("sub")

        if(
            not first_name 
            or not last_name
            or not email
            or not iss
            or not sub
        ):
            return JsonResponse(
                {"error": "A verified SSO identity is required"},
                status=403,
            )

        employee = Employee.objects.filter(
                sso_issuer=iss,
                sso_subject=sub,
                sso_enabled=True,
                employment_status="active",
            ).select_related("role").first()

        if employee:
            refresh = RefreshToken.for_user(employee)
            employee_data = get_user_permissions(employee, refresh)
            return Response(employee_data, status=status.HTTP_200_OK)

        # Do not automatically link an existing employee by email if employee (in 'database' and 'inactive') --> redirect it to admin
        if Employee.objects.filter(
            work_email__iexact=email
        ).exists():
            return JsonResponse(
                {"message": "Contact admin"},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        registration = (
            RegistrationRequest.objects
            .filter(
                sso_issuer=iss,
                sso_subject=sub,
                registration_method="sso",
            )
            .order_by("-created_at")
            .first()
        )

        if registration is None or registration.status == "rejected":
            registration = RegistrationRequest.objects.create(
                sso_issuer=iss,
                sso_subject=sub,
                registration_method="sso",
                work_email=email,
                first_name=first_name,
                last_name=last_name,
            )
        
        return JsonResponse(
            {
                "first_name": registration.first_name,
                "last_name": registration.last_name,
                "email": registration.work_email,
            } 
        )
    
@require_GET
def sso_start(request):
    callback_url = request.build_absolute_uri(
        "/api/auth/sso/callback/"
    )
    return oauth.google.authorize_redirect(
        request,
        callback_url,
    )
@require_GET
def sso_callback(request):
    try:
        token = oauth.google.authorize_access_token(request)
        claims = token.get("userinfo")

        if not claims:
            return JsonResponse(
                {"error": "User information is unavailable"},
                status=401,
            )

    except OAuthError:
        return JsonResponse(
            {"error": "SSO authentication failed"},
            status=401,
        )

    issuer = settings.SSO_ISSUER.rstrip("/")
    subject = claims.get("sub")
    email = claims.get("email")

    if (
        not subject
        or not email
        or claims.get("email_verified") is not True
    ):
        return JsonResponse(
            {"error": "A verified SSO identity is required"},
            status=403,
        )

    employee = Employee.objects.filter(
        sso_issuer=issuer,
        sso_subject=subject,
        sso_enabled=True,
        employment_status="active",
    ).select_related("role").first()

    # Login: existing active employee
    if employee:
        refresh = RefreshToken.for_user(employee)

        response = redirect(f"{FRONTEND_URL}/home")

        response.set_cookie(
            key="access_token",
            value=str(refresh.access_token),
            httponly=True,
            secure=request.is_secure(),  # HTTPS=True, HTTP=False
            samesite="Lax",
            path="/",
            max_age=7 * 24 * 3600,
        )

        response.set_cookie(
            key="refresh_token",
            value=str(refresh),
            httponly=True,
            secure=request.is_secure(),  # HTTPS=True, HTTP=False
            samesite="Lax",
            path="/",
            max_age=7 * 24 * 3600,
        )

        return response
    
    # Do not automatically link an existing employee by email (in 'database' and 'inactive')
    if Employee.objects.filter(
        work_email__iexact=email
    ).exists():
        return redirect(
            f"{FRONTEND_URL}/login?message=contact_admin"
        )

    # Signup: create or retrieve a registration request
    registration, created = (
        RegistrationRequest.objects.get_or_create(
            sso_issuer=issuer,
            sso_subject=subject,
            registration_method="sso",
            defaults={
                "work_email": email,
                "first_name": claims.get("given_name", ""),
                "last_name": claims.get("family_name", ""),
            },
        )
    )

    if registration.status == "rejected":
        return redirect(
            f"{FRONTEND_URL}/login?message=registration_rejected"
        )

    return redirect(
        f"{FRONTEND_URL}/login?message=registration_pending"
    )


class Employees(APIView):
    permission_classes = [IsAuthenticated]  # must be open, the user isn't logged in yet
    pagination_class = StandardPagination
    def get(self, request):
        parameters = request.query_params

        allowed_filters = {
            "employee_id",
            "first_name",
            "last_name",
            "role_id",
            "employee_code",
            "work_email",
            "phone",
            "national_id",
            "gender",
            "employment_status",
            "employment_type",
            "hire_date",
            "department_id",
            "manager_id",
            "position_id",
            "schedule_id",
            "branch_id",
        }

        text_fields = {
            "first_name",
            "last_name",
            "employee_code",
            "work_email",
            "phone",
            "national_id",
        }

        filters = {
            (
                f"{field}__icontains"
                if field in text_fields
                else field
            ): value
            for field, value in parameters.items()
            if field in allowed_filters and value
        }
        try:
            employees = (
                Employee.objects
                .select_related("role")
                .values(
                    "employee_id",
                    "first_name",
                    "last_name",
                    "role__role_name",
                    "employee_code",
                    "work_email",
                    "phone",
                    "national_id",
                    "gender",
                    "employment_status",
                    "employment_type",
                    "hire_date",
                    "department_id",
                    "manager_id",
                    "position_id",
                    "schedule_id",
                    "branch_id",
                )
                .filter(**filters)
                .order_by("employee_id")
            )

            paginator = StandardPagination()

            paginated_employees = paginator.paginate_queryset(
                employees, request, view=self
            )

            employee_data = [
                {
                    **employee,
                    "gender": (
                        Employee.Gender(employee["gender"]).label
                        if employee["gender"] else None
                    ),
                }
                for employee in paginated_employees
            ]

            return paginator.get_paginated_response(employee_data)

        except Exception:
            return Response(
                {"error": "Invalid data entered."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    
    def post(self, request):
        serializer = AddEmployeeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        # You can add any validation logic here if needed
        return Response({"message": "Employee added successfully."})

    def patch(self, request):
        employee_code = request.data.get("employee_code")
        if not employee_code:
            return Response({"error": "Employee code is required."}, status=400)

        try:
            employee = Employee.objects.get(employee_code=employee_code)
        except Employee.DoesNotExist:
            return Response({"error": "Employee not found."}, status=404)

        serializer = UpdateEmployeeSerializer(employee, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        # Save the update and its history rows together (every edited field is
        # logged; see apps/hr/history.py — reuse it in any new employee-editing endpoint)
        before = snapshot_employee(employee)
        with transaction.atomic():
            employee = serializer.save()
            log_employee_changes(employee, before, recorded_by=request.user)

        return Response({"message": "Employee updated successfully."})

    def delete(self, request):
        employee_code = request.data.get("employee_code")
        if not employee_code:
            return Response({"error": "Employee code is required."}, status=400)

        try:
            employee = Employee.objects.get(employee_code=employee_code)
        except Employee.DoesNotExist:
            return Response({"error": "Employee not found."}, status=404)

        employee.delete()
        return Response({"message": "Employee deleted successfully."})